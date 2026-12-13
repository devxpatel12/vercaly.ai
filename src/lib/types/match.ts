import type { JobType, WorkMode } from "@/lib/constants";

export type MatchStatus = "new" | "saved" | "dismissed";

export type JobSummaryDto = {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  type: JobType;
  salary?: { min: number; max: number; currency: string };
  postedAt: string;
};

export type MatchDto = {
  id: string;
  resumeId: string;
  status: MatchStatus;
  /** 0–100 */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation?: string;
  job: JobSummaryDto;
};

export type MatchListDto = {
  items: MatchDto[];
  total: number;
  savedCount: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type MatchRunResult = { resumeId: string; matches: number; jobsReviewed: number };
