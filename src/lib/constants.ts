export const EXPERIENCE_LEVELS = ["student", "entry", "mid", "senior"] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  student: "Student / Intern",
  entry: "Entry level (0–2 yrs)",
  mid: "Mid level (3–5 yrs)",
  senior: "Senior (6+ yrs)",
};

export const JOB_TYPES = ["full-time", "part-time", "internship", "contract"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const PLANS = ["free", "pro"] as const;
export type Plan = (typeof PLANS)[number];

// Vercel serverless request bodies are capped at 4.5 MB, so stay under it.
export const MAX_RESUME_BYTES = 4 * 1024 * 1024;
/** Stored resumes per plan. Free users must upgrade to keep more. */
export const RESUME_LIMIT: Record<Plan, number> = { free: 3, pro: 20 };
export const RESUME_MIN_TEXT_CHARS = 100;
export const RESUME_MAX_TEXT_CHARS = 60_000;
export const RESUME_MAX_PDF_PAGES = 15;

// AI analysis
export const ANALYSIS_QUOTA: Record<Plan, number> = { free: 3, pro: 100 };
/** An analysis stuck "processing" longer than this is considered failed. */
export const ANALYSIS_STALE_MS = 5 * 60 * 1000;
/** Max resume characters sent to the model (≈5k tokens). */
export const AI_MAX_RESUME_CHARS = 20_000;

// Jobs
export const WORK_MODES = ["onsite", "hybrid", "remote"] as const;
export type WorkMode = (typeof WORK_MODES)[number];
export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  onsite: "On-site",
  hybrid: "Hybrid",
  remote: "Remote",
};
export const JOB_TYPE_LABELS: Record<JobType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  internship: "Internship",
  contract: "Contract",
};
export const CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD"] as const;
export const MAX_ACTIVE_POSTINGS_PER_USER = 20;
export const JOBS_PAGE_SIZE = 10;

// Job matching
export const MATCH_QUOTA: Record<Plan, number> = { free: 20, pro: 200 };
/** Max matches stored per resume per run. */
export const MATCH_TOP_K = 50;
/** Top matches that get a written AI explanation. */
export const MATCH_EXPLAIN_TOP_N = 5;
/** Most recent active jobs considered per run (in-app similarity; see matching notes). */
export const MATCH_CANDIDATE_LIMIT = 2000;
/** Max jobs embedded per run; the rest are picked up on the next run. */
export const MATCH_MAX_EMBED_PER_RUN = 200;

// Skill gaps
export const LEARNING_PLAN_QUOTA: Record<Plan, number> = { free: 10, pro: 100 };
/** How many top gaps get a generated learning plan. */
export const GAP_PLAN_SKILLS = 5;
/** Gaps listed on the page. */
export const GAP_LIST_LIMIT = 15;

// Dashboard
/** A match at or above this score counts as a "strong" match in dashboard stats. */
export const STRONG_MATCH_SCORE = 70;
/** Entries shown in the dashboard's recent-activity feed. */
export const ACTIVITY_LIMIT = 6;
