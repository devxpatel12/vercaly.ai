import type { JobType, WorkMode } from "@/lib/constants";

export type JobDto = {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  type: JobType;
  description: string;
  requirements: string[];
  skills: string[];
  salary?: { min: number; max: number; currency: string };
  applyUrl?: string;
  status: "active" | "closed";
  source: "manual" | "seed";
  postedAt: string;
  /** true when the viewing user posted it (can edit/close/delete) */
  isOwner: boolean;
};

export type JobListDto = {
  items: JobDto[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};
