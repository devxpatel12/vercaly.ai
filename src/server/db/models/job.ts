import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";
import {
  CURRENCIES,
  JOB_TYPES,
  WORK_MODES,
  type JobType,
  type WorkMode,
} from "@/lib/constants";

export interface JobAttrs {
  source: "manual" | "seed";
  /** Stable id from an external source (seed script / future job API). */
  externalId?: string;
  /** Owner. Null for seeded/imported jobs, which are read-only through the API. */
  postedBy: Types.ObjectId | null;
  title: string;
  company: string;
  location: string;
  workMode: WorkMode;
  type: JobType;
  description: string;
  requirements: string[];
  skills: string[];
  salary?: { min: number; max: number; currency: string } | null;
  /** Approx. USD of salary.max, for cross-currency sorting only. */
  salaryUsdMax?: number | null;
  applyUrl?: string | null;
  status: "active" | "closed";
  postedAt: Date;
  /** Not selected by default (large). Use `.select("+embedding")`. */
  embedding?: number[];
  embeddingModel?: string;
  /** The job's updatedAt at the time it was embedded; a mismatch means the embedding is stale. */
  embeddingSource?: Date;
}

export type JobDoc = JobAttrs & { _id: Types.ObjectId; createdAt: Date; updatedAt: Date };

const jobSchema = new Schema<JobAttrs>(
  {
    source: { type: String, enum: ["manual", "seed"], required: true },
    externalId: String,
    postedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    location: { type: String, required: true, trim: true, maxlength: 120 },
    workMode: { type: String, enum: WORK_MODES, required: true },
    type: { type: String, enum: JOB_TYPES, required: true },
    description: { type: String, required: true, maxlength: 8000 },
    requirements: { type: [String], default: [] },
    skills: { type: [String], default: [] },
    salary: {
      type: new Schema(
        {
          min: Number,
          max: Number,
          currency: { type: String, enum: CURRENCIES },
        },
        { _id: false },
      ),
      default: null,
    },
    salaryUsdMax: { type: Number, default: null },
    applyUrl: { type: String, default: null },
    status: { type: String, enum: ["active", "closed"], default: "active" },
    postedAt: { type: Date, default: () => new Date() },
    embedding: { type: [Number], select: false },
    embeddingModel: String,
    embeddingSource: Date,
  },
  { timestamps: true },
);

jobSchema.index(
  { title: "text", company: "text", skills: "text", description: "text" },
  { weights: { title: 10, skills: 8, company: 5, description: 1 }, name: "job_text" },
);
jobSchema.index({ status: 1, postedAt: -1 });
jobSchema.index({ postedBy: 1, postedAt: -1 });
jobSchema.index(
  { source: 1, externalId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalId: { $type: "string" } },
    name: "source_external",
  },
);

export const Job: Model<JobAttrs> =
  (models.Job as Model<JobAttrs>) ?? model<JobAttrs>("Job", jobSchema);
