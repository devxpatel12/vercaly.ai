import "server-only";
import type { Types } from "mongoose";
import {
  ACTIVITY_LIMIT,
  ANALYSIS_QUOTA,
  LEARNING_PLAN_QUOTA,
  MATCH_QUOTA,
  type Plan,
} from "@/lib/constants";
import type {
  ActivityItem,
  RecruiterSummaryDto,
  SeekerSummaryDto,
} from "@/lib/types/dashboard";
import { analysisRepository } from "@/server/repositories/analysis-repository";
import { jobRepository } from "@/server/repositories/job-repository";
import { matchRepository } from "@/server/repositories/match-repository";
import { resumeRepository } from "@/server/repositories/resume-repository";

type Viewer = {
  _id: Types.ObjectId;
  plan?: string | null;
  usage?: {
    analysesThisMonth?: number | null;
    matchRunsThisMonth?: number | null;
    learningPlansThisMonth?: number | null;
    periodStart?: Date | null;
  } | null;
};

const TOP_GAPS = 3;
const TOP_POSTINGS = 5;

/** Counters reset lazily on the next use, so a stale period means this month's real usage is 0. */
export function usageThisMonth(viewer: Viewer, now = new Date()) {
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const current = (viewer.usage?.periodStart?.getTime() ?? 0) >= monthStart;
  const n = (v?: number | null) => (current ? (v ?? 0) : 0);
  const plan: Plan = viewer.plan === "pro" ? "pro" : "free";
  return {
    analyses: { used: n(viewer.usage?.analysesThisMonth), limit: ANALYSIS_QUOTA[plan] },
    matchRuns: { used: n(viewer.usage?.matchRunsThisMonth), limit: MATCH_QUOTA[plan] },
    learningPlans: {
      used: n(viewer.usage?.learningPlansThisMonth),
      limit: LEARNING_PLAN_QUOTA[plan],
    },
  };
}

export const dashboardService = {
  /** Everything on a job seeker's dashboard, aggregated from their own data. */
  async seeker(viewer: Viewer): Promise<SeekerSummaryDto> {
    const userId = viewer._id;
    const [resumes, analyses, saved] = await Promise.all([
      resumeRepository.listForUser(userId),
      analysisRepository.recentCompleted(userId, 20),
      matchRepository.recentSaved(userId, ACTIVITY_LIMIT),
    ]);
    const primary = resumes.find((r) => r.isPrimary) ?? resumes[0] ?? null;
    const titles = new Map(resumes.map((r) => [String(r._id), r.title]));

    const [stats, gaps] = primary
      ? await Promise.all([
          matchRepository.liveStats(userId, primary._id),
          matchRepository.skillAggregation(
            userId,
            primary._id,
            "missingSkills",
            TOP_GAPS,
          ),
        ])
      : [null, []];

    const forPrimary = primary
      ? analyses.filter((a) => String(a.resumeId) === String(primary._id))
      : [];
    const latest = forPrimary[0]?.score?.overall ?? null;
    const previous = forPrimary[1]?.score?.overall ?? null;

    const activity: ActivityItem[] = [
      ...resumes.slice(0, ACTIVITY_LIMIT).map((r) => ({
        id: `resume-${r._id}`,
        kind: "resume_uploaded" as const,
        title: "Uploaded a resume",
        detail: r.title,
        at: r.createdAt.toISOString(),
        href: `/resumes/${r._id}`,
      })),
      ...analyses
        .filter((a) => titles.has(String(a.resumeId)))
        .slice(0, ACTIVITY_LIMIT)
        .map((a) => ({
          id: `analysis-${a._id}`,
          kind: "resume_analyzed" as const,
          title: `Resume analyzed: ${a.score?.overall ?? 0}/100`,
          detail: titles.get(String(a.resumeId)),
          at: a.createdAt.toISOString(),
          href: `/analysis/${a.resumeId}`,
        })),
      ...saved.map((s) => ({
        id: `saved-${s._id}`,
        kind: "job_saved" as const,
        title: "Saved a job",
        detail: `${s.title} · ${s.company}`,
        at: s.updatedAt.toISOString(),
        href: `/jobs/${s.jobId}`,
      })),
    ]
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, ACTIVITY_LIMIT);

    return {
      resume: primary
        ? {
            id: String(primary._id),
            title: primary.title,
            score: latest,
            scoreDelta: latest !== null && previous !== null ? latest - previous : null,
          }
        : null,
      matches: {
        total: stats?.total ?? 0,
        strong: stats?.strong ?? 0,
        new: stats?.fresh ?? 0,
        saved: stats?.saved ?? 0,
        average: stats?.average != null ? Math.round(stats.average) : null,
        top: stats?.top != null ? Math.round(stats.top) : null,
      },
      topGaps: gaps.map((g) => ({ skill: g._id, jobCount: g.jobCount })),
      usage: usageThisMonth(viewer),
      activity,
    };
  },

  /** A recruiter's postings plus how much seeker interest they attract (counts only). */
  async recruiter(ownerId: Types.ObjectId): Promise<RecruiterSummaryDto> {
    const [ids, active] = await Promise.all([
      jobRepository.idsForOwner(ownerId),
      jobRepository.countActiveForOwner(ownerId),
    ]);
    const interest = await matchRepository.interestForJobs(ids, TOP_POSTINGS);
    return {
      postings: { total: ids.length, active, closed: Math.max(0, ids.length - active) },
      interest: {
        matches: interest.matches,
        strong: interest.strong,
        topPostings: interest.top.map((t) => ({
          id: String(t._id),
          title: t.title,
          company: t.company,
          matches: t.matches,
          strong: t.strong,
        })),
      },
    };
  },
};
