import "server-only";
import { Types } from "mongoose";
import {
  MATCH_CANDIDATE_LIMIT,
  MATCH_EXPLAIN_TOP_N,
  MATCH_MAX_EMBED_PER_RUN,
  MATCH_QUOTA,
  MATCH_TOP_K,
  type Plan,
} from "@/lib/constants";
import { normalizeSkills } from "@/lib/skills";
import type {
  MatchDto,
  MatchListDto,
  MatchRunResult,
  MatchStatus,
} from "@/lib/types/match";
import type { ListMatchesQuery } from "@/lib/validations/match";
import { embedTexts, getEmbeddingModel } from "@/server/ai/embeddings";
import { explainMatches } from "@/server/ai/explain-matches";
import type { JobDoc } from "@/server/db/models/job";
import type { AnalysisDoc } from "@/server/db/models/resume-analysis";
import { hashText } from "@/server/extraction";
import { AppError, notFound } from "@/server/lib/errors";
import { MATCHING_VERSION, computeMatch, cosine } from "@/server/matching";
import { analysisRepository } from "@/server/repositories/analysis-repository";
import { jobRepository } from "@/server/repositories/job-repository";
import {
  matchRepository,
  type MatchWithJob,
} from "@/server/repositories/match-repository";
import { resumeRepository } from "@/server/repositories/resume-repository";
import { userRepository } from "@/server/repositories/user-repository";

type Runner = {
  _id: Types.ObjectId;
  plan?: string | null;
  profile?: { skills?: string[] | null } | null;
};

const RESUME_EMBED_CHARS = 6000;
const JOB_EMBED_CHARS = 6000;

/** Text embedded for a resume: structured facts first, then the body. */
export function buildResumeEmbeddingText(
  resumeText: string,
  analysis?: Pick<AnalysisDoc, "result"> | null,
): string {
  const ex = analysis?.result?.extracted;
  const head = ex
    ? `Titles: ${ex.titles.join(", ")}\nSkills: ${ex.skills.join(", ")}\n\n`
    : "";
  return (head + resumeText).slice(0, RESUME_EMBED_CHARS);
}

export function buildJobEmbeddingText(
  j: Pick<JobDoc, "title" | "company" | "skills" | "requirements" | "description">,
): string {
  return `${j.title} at ${j.company}.\nSkills: ${(j.skills ?? []).join(", ")}\nRequirements: ${(j.requirements ?? []).join("; ")}\n\n${j.description}`.slice(
    0,
    JOB_EMBED_CHARS,
  );
}

export function toMatchDto(m: MatchWithJob): MatchDto {
  return {
    id: String(m._id),
    resumeId: String(m.resumeId),
    status: m.status,
    score: m.score,
    matchedSkills: m.matchedSkills ?? [],
    missingSkills: m.missingSkills ?? [],
    explanation: m.explanation ?? undefined,
    job: {
      id: String(m.job._id),
      title: m.job.title,
      company: m.job.company,
      location: m.job.location,
      workMode: m.job.workMode,
      type: m.job.type,
      salary:
        m.job.salary?.min != null
          ? {
              min: m.job.salary.min,
              max: m.job.salary.max!,
              currency: m.job.salary.currency!,
            }
          : undefined,
      postedAt: m.job.postedAt.toISOString(),
    },
  };
}

async function resolveResume(userId: Types.ObjectId, resumeId?: string) {
  const resume = resumeId
    ? await resumeRepository.findByIdForUser(userId, resumeId)
    : await resumeRepository.findPrimary(userId);
  if (!resume) {
    throw resumeId
      ? notFound("Resume")
      : new AppError("NOT_FOUND", "Upload a resume first to find matches.");
  }
  return resume;
}

export const matchService = {
  /**
   * Rank active jobs against the resume: embed (only what changed), score with
   * similarity + skill coverage, explain the top few, and store the best matches.
   */
  async run(user: Runner, resumeId?: string): Promise<MatchRunResult> {
    const resume = await resolveResume(user._id, resumeId);

    const limit = MATCH_QUOTA[(user.plan as Plan) ?? "free"] ?? MATCH_QUOTA.free;
    if (!(await userRepository.consumeMatchRun(user._id, limit))) {
      throw new AppError(
        "RATE_LIMITED",
        `You've used all ${limit} match runs for this month.`,
      );
    }

    try {
      const analysis = await analysisRepository.latestCompleted(user._id, resume._id);
      const resumeSkills = normalizeSkills([
        ...(analysis?.result?.extracted.skills ?? []),
        ...(user.profile?.skills ?? []),
      ]);

      // 1. resume embedding (reused unless the text, model or analysis facts changed)
      const model = getEmbeddingModel();
      const resumeText = buildResumeEmbeddingText(resume.text, analysis);
      const hash = hashText(`${model}\n${resumeText}`);
      const stored = await resumeRepository.getEmbedding(user._id, resume._id);
      let resumeVec = stored?.embeddingHash === hash ? stored.embedding : undefined;
      if (!resumeVec?.length) {
        [resumeVec] = await embedTexts([resumeText]);
        await resumeRepository.setEmbedding(user._id, resume._id, {
          embedding: resumeVec,
          embeddingModel: model,
          embeddingHash: hash,
        });
      }

      // 2. job embeddings: only new/changed jobs are (re)embedded
      const candidates = await jobRepository.activeCandidates(MATCH_CANDIDATE_LIMIT);
      const stale = candidates
        .filter(
          (c) =>
            !c.embedding?.length ||
            c.embeddingModel !== model ||
            c.embeddingSource?.getTime() !== c.updatedAt.getTime(),
        )
        .slice(0, MATCH_MAX_EMBED_PER_RUN);
      if (stale.length) {
        const full = await jobRepository.findManyFull(stale.map((s) => s._id));
        const vectors = await embedTexts(full.map(buildJobEmbeddingText));
        const updates = full.map((j, i) => ({
          id: j._id,
          embedding: vectors[i],
          model,
          source: j.updatedAt,
        }));
        await jobRepository.setEmbeddings(updates);
        const byId = new Map(updates.map((u) => [String(u.id), u]));
        for (const c of candidates) {
          const u = byId.get(String(c._id));
          if (u) {
            c.embedding = u.embedding;
            c.embeddingModel = u.model;
            c.embeddingSource = u.source;
          }
        }
      }

      // 3. score + rank
      const ranked = candidates
        .filter((c) => c.embedding?.length && c.embeddingModel === model)
        .map((c) => ({
          c,
          ...computeMatch(
            cosine(resumeVec!, c.embedding!),
            resumeSkills,
            c.skills ?? [],
            resume.text,
          ),
        }))
        .sort(
          (a, b) => b.score - a.score || b.c.postedAt.getTime() - a.c.postedAt.getTime(),
        )
        .slice(0, MATCH_TOP_K);

      // 4. explain the top few (best-effort)
      const explanations = await explainMatches(
        { summary: analysis?.result?.summary, skills: resumeSkills },
        ranked.slice(0, MATCH_EXPLAIN_TOP_N).map((r) => ({
          jobId: String(r.c._id),
          title: r.c.title,
          company: r.c.company,
          score: r.score,
          matchedSkills: r.matchedSkills,
          missingSkills: r.missingSkills,
        })),
      );

      // 5. persist (keeps saved/dismissed status) and prune old un-actioned matches
      await matchRepository.upsertMany(
        user._id,
        resume._id,
        ranked.map((r) => ({
          jobId: r.c._id,
          score: r.score,
          similarity: r.similarity,
          matchedSkills: r.matchedSkills,
          missingSkills: r.missingSkills,
          explanation: explanations[String(r.c._id)],
          matchingVersion: MATCHING_VERSION,
        })),
      );
      await matchRepository.deleteStaleNew(
        user._id,
        resume._id,
        ranked.map((r) => r.c._id),
      );

      return {
        resumeId: String(resume._id),
        matches: ranked.length,
        jobsReviewed: candidates.length,
      };
    } catch (err) {
      await userRepository.refundMatchRun(user._id); // a failed run shouldn't cost the user
      throw err;
    }
  },

  /** Matches for the given (or primary) resume. No resume → empty list, not an error. */
  async list(userId: Types.ObjectId, query: ListMatchesQuery): Promise<MatchListDto> {
    const empty = {
      items: [],
      total: 0,
      savedCount: 0,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: 1,
    };
    const resume = query.resumeId
      ? await resumeRepository.findByIdForUser(userId, query.resumeId)
      : await resumeRepository.findPrimary(userId);
    if (!resume) return empty;

    const [{ items, total }, savedCount] = await Promise.all([
      matchRepository.list(userId, resume._id, {
        savedOnly: query.saved,
        page: query.page,
        pageSize: query.pageSize,
      }),
      matchRepository.countSaved(userId, resume._id),
    ]);
    return {
      items: items.map(toMatchDto),
      total,
      savedCount,
      page: query.page,
      pageSize: query.pageSize,
      pageCount: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  },

  async setStatus(
    userId: Types.ObjectId,
    id: string,
    status: MatchStatus,
  ): Promise<void> {
    if (!(await matchRepository.updateStatus(userId, id, status)))
      throw notFound("Match");
  },

  /** For the job detail page: how well this job fits the viewer, if it was ever matched. */
  async forJob(userId: Types.ObjectId, jobId: string) {
    if (!Types.ObjectId.isValid(jobId)) return null;
    const m = await matchRepository.findBestForJob(userId, new Types.ObjectId(jobId));
    return m
      ? {
          id: String(m._id),
          status: m.status,
          score: m.score,
          matchedSkills: m.matchedSkills ?? [],
          missingSkills: m.missingSkills ?? [],
          explanation: m.explanation ?? undefined,
        }
      : null;
  },

  async deleteAllForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await matchRepository.deleteAllForResume(userId, resumeId);
  },
  async deleteAllForUser(userId: Types.ObjectId) {
    await matchRepository.deleteAllForUser(userId);
  },
};
