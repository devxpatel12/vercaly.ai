import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";
import type {
  AnalysisResult,
  AnalysisStatus,
  ScoreBreakdown,
} from "@/lib/types/analysis";

export interface AnalysisAttrs {
  resumeId: Types.ObjectId;
  userId: Types.ObjectId;
  status: AnalysisStatus;
  model: string;
  promptVersion: string;
  scoringVersion: string;
  /** User-safe failure message. */
  error?: string;
  /** Whether the monthly quota unit was returned (guards double refunds). */
  refunded: boolean;
  result?: AnalysisResult;
  score?: { overall: number; breakdown: ScoreBreakdown };
}

export type AnalysisDoc = AnalysisAttrs & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const analysisSchema = new Schema<AnalysisAttrs>(
  {
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["processing", "completed", "failed"], required: true },
    model: { type: String, required: true },
    promptVersion: { type: String, required: true },
    scoringVersion: { type: String, required: true },
    error: String,
    refunded: { type: Boolean, default: false },
    result: { type: Schema.Types.Mixed },
    score: {
      overall: Number,
      breakdown: {
        structure: Number,
        content: Number,
        impact: Number,
        keywords: Number,
        ats: Number,
        formatting: Number,
      },
    },
  },
  { timestamps: true },
);

analysisSchema.index({ resumeId: 1, createdAt: -1 });
// At most one in-flight analysis per resume (race-safe against double clicks / retries).
analysisSchema.index(
  { resumeId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "processing" },
    name: "one_processing_per_resume",
  },
);

export const ResumeAnalysis: Model<AnalysisAttrs> =
  (models.ResumeAnalysis as Model<AnalysisAttrs>) ??
  model<AnalysisAttrs>("ResumeAnalysis", analysisSchema);
