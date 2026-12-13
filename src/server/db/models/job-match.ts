import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";
import type { MatchStatus } from "@/lib/types/match";

export interface MatchAttrs {
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  jobId: Types.ObjectId;
  /** 0–100 */
  score: number;
  /** raw cosine similarity */
  similarity: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation?: string;
  status: MatchStatus;
  matchingVersion: string;
}

export type MatchDoc = MatchAttrs & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const matchSchema = new Schema<MatchAttrs>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true },
    jobId: { type: Schema.Types.ObjectId, ref: "Job", required: true },
    score: { type: Number, required: true },
    similarity: { type: Number, required: true },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    explanation: String,
    status: { type: String, enum: ["new", "saved", "dismissed"], default: "new" },
    matchingVersion: { type: String, required: true },
  },
  { timestamps: true },
);

matchSchema.index({ resumeId: 1, jobId: 1 }, { unique: true });
matchSchema.index({ userId: 1, resumeId: 1, score: -1 });
matchSchema.index({ jobId: 1 });

export const JobMatch: Model<MatchAttrs> =
  (models.JobMatch as Model<MatchAttrs>) ?? model<MatchAttrs>("JobMatch", matchSchema);
