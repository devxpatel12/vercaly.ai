import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import { Job } from "@/server/db/models/job";
import { JobMatch, type MatchAttrs, type MatchDoc } from "@/server/db/models/job-match";
import type { JobDoc } from "@/server/db/models/job";
import type { MatchStatus } from "@/lib/types/match";

const oid = (id: string) => (Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null);

export type MatchWithJob = MatchDoc & {
  job: Pick<
    JobDoc,
    "_id" | "title" | "company" | "location" | "workMode" | "type" | "salary" | "postedAt"
  >;
};

export type UpsertMatch = Omit<MatchAttrs, "status" | "userId" | "resumeId"> & {
  jobId: Types.ObjectId;
};

/** Every read/write is scoped by userId. */
export const matchRepository = {
  /**
   * Insert new matches (status "new") or refresh scores on existing ones while
   * preserving the user's saved/dismissed status.
   */
  async upsertMany(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    items: UpsertMatch[],
  ) {
    if (items.length === 0) return;
    await connectDB();
    await JobMatch.bulkWrite(
      items.map((m) => ({
        updateOne: {
          filter: { resumeId, jobId: m.jobId, userId },
          update: {
            $set: {
              score: m.score,
              similarity: m.similarity,
              matchedSkills: m.matchedSkills,
              missingSkills: m.missingSkills,
              matchingVersion: m.matchingVersion,
              ...(m.explanation ? { explanation: m.explanation } : {}),
            },
            $setOnInsert: { status: "new" as const },
            ...(m.explanation ? {} : { $unset: { explanation: "" } }),
          },
          upsert: true,
        },
      })),
    );
  },

  /** After a re-run, drop old un-actioned matches that fell out of the top set (keeps saved/dismissed). */
  async deleteStaleNew(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    keepJobIds: Types.ObjectId[],
  ) {
    await connectDB();
    await JobMatch.deleteMany({
      userId,
      resumeId,
      status: "new",
      jobId: { $nin: keepJobIds },
    });
  },

  /** Page of matches whose job is still active, best first. Dismissed are hidden. */
  async list(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    opts: { savedOnly: boolean; page: number; pageSize: number },
  ) {
    await connectDB();
    const statuses: MatchStatus[] = opts.savedOnly ? ["saved"] : ["new", "saved"];
    const [res] = await JobMatch.aggregate<{
      items: MatchWithJob[];
      total: { n: number }[];
    }>([
      { $match: { userId, resumeId, status: { $in: statuses } } },
      {
        $lookup: {
          from: Job.collection.name,
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
      { $match: { "job.status": "active" } },
      {
        $project: {
          "job.description": 0,
          "job.embedding": 0,
          "job.requirements": 0,
          "job.skills": 0,
        },
      },
      { $sort: { score: -1, _id: 1 } },
      {
        $facet: {
          items: [{ $skip: (opts.page - 1) * opts.pageSize }, { $limit: opts.pageSize }],
          total: [{ $count: "n" }],
        },
      },
    ]);
    return { items: res?.items ?? [], total: res?.total[0]?.n ?? 0 };
  },

  async countSaved(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    return JobMatch.countDocuments({ userId, resumeId, status: "saved" });
  },

  async updateStatus(userId: Types.ObjectId, id: string, status: MatchStatus) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return (await JobMatch.findOneAndUpdate(
      { _id, userId },
      { $set: { status } },
      { returnDocument: "after", lean: true },
    )) as unknown as MatchDoc | null;
  },

  /** The user's best match for a job across their resumes (for the job detail page). */
  async findBestForJob(userId: Types.ObjectId, jobId: Types.ObjectId) {
    await connectDB();
    return (await JobMatch.findOne({ userId, jobId, status: { $ne: "dismissed" } })
      .sort({ score: -1 })
      .lean()) as unknown as MatchDoc | null;
  },

  /** A job was deleted: its matches (any user) are meaningless. System-level, not user-facing. */
  async deleteByJob(jobId: Types.ObjectId) {
    await connectDB();
    await JobMatch.deleteMany({ jobId });
  },

  async deleteAllForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    await JobMatch.deleteMany({ userId, resumeId });
  },

  async deleteAllForUser(userId: Types.ObjectId) {
    await connectDB();
    await JobMatch.deleteMany({ userId });
  },

  /**
   * Skills the user's live (active-job, not dismissed) matches ask for, grouped.
   * `missing` = skills they lack; `matched` = skills they already have.
   * Pure aggregation: no AI involved.
   */
  async skillAggregation(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    field: "missingSkills" | "matchedSkills",
    limit: number,
  ) {
    await connectDB();
    return JobMatch.aggregate<{
      _id: string;
      jobCount: number;
      jobs: Array<{ id: Types.ObjectId; title: string; company: string }>;
    }>([
      { $match: { userId, resumeId, status: { $ne: "dismissed" } } },
      {
        $lookup: {
          from: Job.collection.name,
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
      { $match: { "job.status": "active" } },
      { $unwind: `$${field}` },
      { $sort: { score: -1 } },
      {
        $group: {
          _id: `$${field}`,
          jobCount: { $sum: 1 },
          jobs: {
            $push: { id: "$job._id", title: "$job.title", company: "$job.company" },
          },
          bestScore: { $max: "$score" },
        },
      },
      { $sort: { jobCount: -1, bestScore: -1, _id: 1 } },
      { $limit: limit },
      { $project: { jobCount: 1, jobs: { $slice: ["$jobs", 3] } } },
    ]);
  },

  /** How many live matches the aggregation is over (the denominator for "share"). */
  async countLive(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    const [r] = await JobMatch.aggregate<{ n: number }>([
      { $match: { userId, resumeId, status: { $ne: "dismissed" } } },
      {
        $lookup: {
          from: Job.collection.name,
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
      { $match: { "job.status": "active" } },
      { $count: "n" },
    ]);
    return r?.n ?? 0;
  },
};
