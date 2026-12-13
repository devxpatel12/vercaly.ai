import "server-only";
import { Types } from "mongoose";
import {
  GAP_LIST_LIMIT,
  GAP_PLAN_SKILLS,
  LEARNING_PLAN_QUOTA,
  type Plan,
} from "@/lib/constants";
import type {
  LearningPlanDto,
  SkillGapDto,
  SkillGapReportDto,
} from "@/lib/types/skill-gap";
import { generateLearningPlan } from "@/server/ai/learning-plan";
import type { PlanDoc } from "@/server/db/models/learning-plan";
import { hashText } from "@/server/extraction";
import { AppError, notFound } from "@/server/lib/errors";
import { analysisRepository } from "@/server/repositories/analysis-repository";
import { matchRepository } from "@/server/repositories/match-repository";
import { planRepository } from "@/server/repositories/plan-repository";
import { resumeRepository } from "@/server/repositories/resume-repository";
import { userRepository } from "@/server/repositories/user-repository";

type Runner = {
  _id: Types.ObjectId;
  plan?: string | null;
  profile?: { skills?: string[] | null } | null;
};

const planHash = (skills: string[]) => hashText(skills.join("\n"));

function toPlanDto(p: PlanDoc, currentHash: string): LearningPlanDto {
  return {
    items: p.items,
    createdAt: p.createdAt.toISOString(),
    upToDate: p.skillsHash === currentHash,
  };
}

async function resolveResume(userId: Types.ObjectId, resumeId?: string) {
  return resumeId
    ? resumeRepository.findByIdForUser(userId, resumeId)
    : resumeRepository.findPrimary(userId);
}

async function loadGaps(
  userId: Types.ObjectId,
  resumeId: Types.ObjectId,
): Promise<{
  jobsConsidered: number;
  gaps: SkillGapDto[];
}> {
  const [jobsConsidered, missing] = await Promise.all([
    matchRepository.countLive(userId, resumeId),
    matchRepository.skillAggregation(userId, resumeId, "missingSkills", GAP_LIST_LIMIT),
  ]);
  return {
    jobsConsidered,
    gaps: missing.map((m) => ({
      skill: m._id,
      jobCount: m.jobCount,
      share: jobsConsidered ? Math.round((m.jobCount / jobsConsidered) * 100) : 0,
      exampleJobs: m.jobs.map((j) => ({
        id: String(j.id),
        title: j.title,
        company: j.company,
      })),
    })),
  };
}

export const skillGapService = {
  /** Gaps are derived from existing matches, so they're free and instant. */
  async get(userId: Types.ObjectId, resumeId?: string): Promise<SkillGapReportDto> {
    const resume = await resolveResume(userId, resumeId);
    if (!resume) {
      if (resumeId) throw notFound("Resume");
      return { resumeId: null, jobsConsidered: 0, gaps: [], strengths: [], plan: null };
    }
    const [{ jobsConsidered, gaps }, strengths, plan] = await Promise.all([
      loadGaps(userId, resume._id),
      matchRepository.skillAggregation(userId, resume._id, "matchedSkills", 8),
      planRepository.find(userId, resume._id),
    ]);
    const hash = planHash(gaps.slice(0, GAP_PLAN_SKILLS).map((g) => g.skill));
    return {
      resumeId: String(resume._id),
      jobsConsidered,
      gaps,
      strengths: strengths.map((s) => ({ skill: s._id, jobCount: s.jobCount })),
      plan: plan ? toPlanDto(plan, hash) : null,
    };
  },

  /**
   * Generate a learning plan for the top gaps. If a plan for exactly these skills
   * already exists it's returned without calling the AI or using quota.
   */
  async generatePlan(user: Runner, resumeId?: string): Promise<LearningPlanDto> {
    const resume = await resolveResume(user._id, resumeId);
    if (!resume)
      throw resumeId
        ? notFound("Resume")
        : new AppError("NOT_FOUND", "Upload a resume first.");

    const { gaps } = await loadGaps(user._id, resume._id);
    const top = gaps.slice(0, GAP_PLAN_SKILLS);
    if (top.length === 0) {
      throw new AppError("BAD_REQUEST", "No skill gaps yet. Find job matches first.");
    }
    const hash = planHash(top.map((g) => g.skill));
    const existing = await planRepository.find(user._id, resume._id);
    if (existing && existing.skillsHash === hash) return toPlanDto(existing, hash);

    const limit =
      LEARNING_PLAN_QUOTA[(user.plan as Plan) ?? "free"] ?? LEARNING_PLAN_QUOTA.free;
    if (!(await userRepository.consumeLearningPlan(user._id, limit))) {
      throw new AppError(
        "RATE_LIMITED",
        `You've used all ${limit} learning plans for this month.`,
      );
    }
    try {
      const analysis = await analysisRepository.latestCompleted(user._id, resume._id);
      const have = [
        ...(analysis?.result?.extracted.skills ?? []),
        ...(user.profile?.skills ?? []),
      ];
      const out = await generateLearningPlan({
        candidate: { summary: analysis?.result?.summary, skills: have },
        gaps: top.map((g) => ({
          skill: g.skill,
          jobCount: g.jobCount,
          exampleTitles: g.exampleJobs.map((j) => j.title),
        })),
      });
      const saved = await planRepository.replace(user._id, resume._id, {
        skillsHash: hash,
        items: out.items,
        model: out.model,
      });
      return toPlanDto(saved, hash);
    } catch (err) {
      await userRepository.refundLearningPlan(user._id);
      throw err;
    }
  },

  async deleteAllForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await planRepository.deleteAllForResume(userId, resumeId);
  },
};
