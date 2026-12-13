import "server-only";
import { connectDB } from "@/server/db/connect";
import type { Types } from "mongoose";
import { User } from "@/server/db/models/user";

export type UsageCounter =
  "analysesThisMonth" | "matchRunsThisMonth" | "learningPlansThisMonth";

export type ClerkUserFields = {
  email: string;
  name: string;
  avatarUrl: string;
};

export const userRepository = {
  async findByClerkId(clerkId: string) {
    await connectDB();
    return User.findOne({ clerkId }).lean();
  },

  /** Race-safe: concurrent first requests converge on one document. */
  async upsertFromClerk(clerkId: string, fields: ClerkUserFields) {
    await connectDB();
    return User.findOneAndUpdate(
      { clerkId },
      { $set: fields, $setOnInsert: { clerkId } },
      { upsert: true, returnDocument: "after", lean: true },
    );
  },

  async findById(id: Types.ObjectId) {
    await connectDB();
    return User.findById(id).lean();
  },

  /**
   * Add `days` of Pro. Stacks onto any remaining time (renewing early never loses days).
   * One atomic pipeline update, so concurrent grants can't overwrite each other.
   */
  async grantPro(userId: Types.ObjectId, days: number) {
    await connectDB();
    return User.findOneAndUpdate(
      { _id: userId },
      [
        {
          $set: {
            plan: "pro",
            planExpiresAt: {
              $dateAdd: {
                startDate: { $max: ["$$NOW", { $ifNull: ["$planExpiresAt", "$$NOW"] }] },
                unit: "day",
                amount: days,
              },
            },
          },
        },
      ],
      { returnDocument: "after", lean: true, updatePipeline: true },
    );
  },

  async updateByClerkId(clerkId: string, set: Record<string, unknown>) {
    await connectDB();
    return User.findOneAndUpdate(
      { clerkId },
      { $set: set },
      { returnDocument: "after", lean: true },
    );
  },

  async deleteByClerkId(clerkId: string) {
    await connectDB();
    await User.deleteOne({ clerkId });
  },

  /**
   * Atomically take one unit from a monthly counter. Resets all counters when a new
   * UTC month has started. Returns false when the quota is exhausted.
   */
  async consumeUsage(
    userId: Types.ObjectId,
    counter: UsageCounter,
    limit: number,
  ): Promise<boolean> {
    await connectDB();
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    await User.updateOne(
      { _id: userId, "usage.periodStart": { $lt: monthStart } },
      {
        $set: {
          "usage.analysesThisMonth": 0,
          "usage.matchRunsThisMonth": 0,
          "usage.learningPlansThisMonth": 0,
          "usage.periodStart": monthStart,
        },
      },
    );
    const updated = await User.findOneAndUpdate(
      { _id: userId, [`usage.${counter}`]: { $lt: limit } },
      { $inc: { [`usage.${counter}`]: 1 } },
      { returnDocument: "after", lean: true },
    );
    return updated !== null;
  },

  async refundUsage(userId: Types.ObjectId, counter: UsageCounter) {
    await connectDB();
    await User.updateOne(
      { _id: userId, [`usage.${counter}`]: { $gt: 0 } },
      { $inc: { [`usage.${counter}`]: -1 } },
    );
  },

  consumeAnalysis(userId: Types.ObjectId, limit: number) {
    return this.consumeUsage(userId, "analysesThisMonth", limit);
  },
  refundAnalysis(userId: Types.ObjectId) {
    return this.refundUsage(userId, "analysesThisMonth");
  },
  consumeMatchRun(userId: Types.ObjectId, limit: number) {
    return this.consumeUsage(userId, "matchRunsThisMonth", limit);
  },
  refundMatchRun(userId: Types.ObjectId) {
    return this.refundUsage(userId, "matchRunsThisMonth");
  },
  consumeLearningPlan(userId: Types.ObjectId, limit: number) {
    return this.consumeUsage(userId, "learningPlansThisMonth", limit);
  },
  refundLearningPlan(userId: Types.ObjectId) {
    return this.refundUsage(userId, "learningPlansThisMonth");
  },
};
