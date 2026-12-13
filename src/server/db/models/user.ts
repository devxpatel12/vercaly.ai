import "server-only";
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";
import { EXPERIENCE_LEVELS, JOB_TYPES, PLANS } from "@/lib/constants";
import { DEFAULT_ROLE, ROLES } from "@/lib/permissions";

const userSchema = new Schema(
  {
    clerkId: { type: String, required: true, unique: true, index: true },
    email: { type: String, lowercase: true, trim: true, default: "" },
    name: { type: String, trim: true, default: "" },
    avatarUrl: { type: String, default: "" },
    profile: {
      headline: { type: String, trim: true, default: "" },
      location: { type: String, trim: true, default: "" },
      targetRoles: { type: [String], default: [] },
      experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, default: "student" },
      desiredJobTypes: { type: [String], enum: JOB_TYPES, default: [] },
      skills: { type: [String], default: [] },
    },
    role: { type: String, enum: ROLES, default: DEFAULT_ROLE },
    plan: { type: String, enum: PLANS, default: "free" },
    /** Pro is active only until this moment (see effectivePlan). */
    planExpiresAt: { type: Date },
    usage: {
      analysesThisMonth: { type: Number, default: 0 },
      matchRunsThisMonth: { type: Number, default: 0 },
      learningPlansThisMonth: { type: Number, default: 0 },
      periodStart: { type: Date, default: () => new Date() },
    },
    onboardingCompleted: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema> & {
  _id: import("mongoose").Types.ObjectId;
};

export const User: Model<InferSchemaType<typeof userSchema>> =
  (models.User as Model<InferSchemaType<typeof userSchema>>) ?? model("User", userSchema);
