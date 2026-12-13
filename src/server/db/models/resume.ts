import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ResumeAttrs {
  userId: Types.ObjectId;
  title: string;
  file: { storageKey: string; originalName: string; mimeType: string; sizeBytes: number };
  text: string;
  textHash: string;
  wordCount: number;
  isPrimary: boolean;
  /** Not selected by default (large). Use `.select("+embedding")`. */
  embedding?: number[];
  embeddingModel?: string;
  /** Hash of the text that was embedded; changes when model or inputs change. */
  embeddingHash?: string;
}

export type ResumeDoc = ResumeAttrs & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};
export type ResumeSummaryDoc = Omit<ResumeDoc, "text">;

const resumeSchema = new Schema<ResumeAttrs>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    file: {
      storageKey: { type: String, required: true },
      originalName: { type: String, required: true },
      mimeType: { type: String, required: true },
      sizeBytes: { type: Number, required: true },
    },
    text: { type: String, required: true },
    /** sha256 of normalized text: de-duplicates uploads and caches analyses. */
    textHash: { type: String, required: true },
    wordCount: { type: Number, required: true },
    isPrimary: { type: Boolean, default: false },
    embedding: { type: [Number], select: false },
    embeddingModel: String,
    embeddingHash: String,
  },
  { timestamps: true },
);

resumeSchema.index({ userId: 1, createdAt: -1 });
resumeSchema.index({ userId: 1, textHash: 1 }, { unique: true });

export const Resume: Model<ResumeAttrs> =
  (models.Resume as Model<ResumeAttrs>) ?? model<ResumeAttrs>("Resume", resumeSchema);
