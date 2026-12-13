export type ActivityKind = "resume_uploaded" | "resume_analyzed" | "job_saved";

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  title: string;
  detail?: string;
  /** ISO timestamp */
  at: string;
  href: string;
};

export type UsageMeter = { used: number; limit: number };

export type SeekerSummaryDto = {
  resume: {
    id: string;
    title: string;
    /** Latest completed analysis, 0–100. Null until the resume is analyzed. */
    score: number | null;
    /** Change versus the analysis before it. Null when there is only one (or none). */
    scoreDelta: number | null;
  } | null;
  matches: {
    /** Live matches: active job, not dismissed. */
    total: number;
    strong: number;
    new: number;
    saved: number;
    average: number | null;
    top: number | null;
  };
  topGaps: Array<{ skill: string; jobCount: number }>;
  usage: { analyses: UsageMeter; matchRuns: UsageMeter; learningPlans: UsageMeter };
  activity: ActivityItem[];
};

export type RecruiterSummaryDto = {
  postings: { total: number; active: number; closed: number };
  /** Matches seekers have with this recruiter's active postings (one per seeker resume). */
  interest: {
    matches: number;
    strong: number;
    topPostings: Array<{
      id: string;
      title: string;
      company: string;
      matches: number;
      strong: number;
    }>;
  };
};

export type DashboardDto =
  | { role: "job_seeker"; summary: SeekerSummaryDto }
  | { role: "recruiter"; summary: RecruiterSummaryDto };
