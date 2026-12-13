import "server-only";
import type { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import {
  LearningPlan,
  type PlanAttrs,
  type PlanDoc,
} from "@/server/db/models/learning-plan";

export const planRepository = {
  async find(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    return (await LearningPlan.findOne({
      userId,
      resumeId,
    }).lean()) as unknown as PlanDoc | null;
  },

  async replace(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    v: Pick<PlanAttrs, "skillsHash" | "items" | "model">,
  ) {
    await connectDB();
    return (await LearningPlan.findOneAndUpdate(
      { userId, resumeId },
      { $set: v },
      { upsert: true, returnDocument: "after", lean: true },
    )) as unknown as PlanDoc;
  },

  async deleteAllForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    await LearningPlan.deleteMany({ userId, resumeId });
  },
  async deleteAllForUser(userId: Types.ObjectId) {
    await connectDB();
    await LearningPlan.deleteMany({ userId });
  },
};
