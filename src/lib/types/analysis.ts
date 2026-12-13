export type AnalysisStatus = "processing" | "completed" | "failed";

export type ScoreBreakdown = {
  structure: number;
  content: number;
  impact: number;
  keywords: number;
  ats: number;
  formatting: number;
};

export type Suggestion = {
  section: string;
  issue: string;
  fix: string;
  priority: "high" | "medium" | "low";
};

export type AnalysisResult = {
  summary: string;
  strengths: string[];
  weaknesses: string[];
  suggestions: Suggestion[];
  extracted: {
    skills: string[];
    experienceYears: number;
    education: string[];
    titles: string[];
  };
  atsIssues: string[];
};

export type AnalysisDto = {
  id: string;
  resumeId: string;
  status: AnalysisStatus;
  error?: string;
  createdAt: string;
  score?: { overall: number; breakdown: ScoreBreakdown };
  result?: AnalysisResult;
};
