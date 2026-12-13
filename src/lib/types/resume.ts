export type ResumeSummaryDto = {
  id: string;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  wordCount: number;
  isPrimary: boolean;
  createdAt: string;
};

export type ResumeDetailDto = ResumeSummaryDto & { text: string };
