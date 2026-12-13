import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";

export interface PlanAttrs {
  userId: Types.ObjectId;
  resumeId: Types.ObjectId;
  /** Hash of the ordered skills the plan covers; a different hash means the gaps changed. */
  skillsHash: string;
  items: Array<{
    skill: string;
    whyItMatters: string;
    steps: string[];
    projectIdea: string;
    estimatedWeeks: number;
  }>;
  model: string;
}
export type PlanDoc = PlanAttrs & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const planSchema = new Schema<PlanAttrs>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume", required: true },
    skillsHash: { type: String, required: true },
    items: [
      {
        _id: false,
        skill: String,
        whyItMatters: String,
        steps: [String],
        projectIdea: String,
        estimatedWeeks: Number,
      },
    ],
    model: { type: String, required: true },
  },
  { timestamps: true },
);
// One current plan per resume; regenerating replaces it.
planSchema.index({ resumeId: 1 }, { unique: true });
planSchema.index({ userId: 1 });

export const LearningPlan: Model<PlanAttrs> =
  (models.LearningPlan as Model<PlanAttrs>) ??
  model<PlanAttrs>("LearningPlan", planSchema);
