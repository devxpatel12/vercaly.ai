import type { JobType } from "@/lib/constants";

/** Shape the dashboard matches table renders (mapped from MatchDto). */
export type JobMatchRow = {
  /** Match id (for status changes). */
  id: string;
  jobId: string;
  title: string;
  company: string;
  type: JobType;
  salary?: { min: number; max: number; currency: string };
  /** 0–100 */
  score: number;
  postedDaysAgo: number;
  isNew: boolean;
  saved: boolean;
};
