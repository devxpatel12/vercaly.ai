export type GapJobDto = { id: string; title: string; company: string };

export type SkillGapDto = {
  skill: string;
  /** Number of your matched jobs asking for it. */
  jobCount: number;
  /** jobCount / jobsConsidered, 0–100. */
  share: number;
  exampleJobs: GapJobDto[];
};

export type StrengthDto = { skill: string; jobCount: number };

export type LearningPlanItem = {
  skill: string;
  whyItMatters: string;
  steps: string[];
  projectIdea: string;
  estimatedWeeks: number;
};

export type LearningPlanDto = {
  items: LearningPlanItem[];
  createdAt: string;
  /** False when the gaps changed since the plan was made. */
  upToDate: boolean;
};

export type SkillGapReportDto = {
  resumeId: string | null;
  jobsConsidered: number;
  gaps: SkillGapDto[];
  strengths: StrengthDto[];
  plan: LearningPlanDto | null;
};
