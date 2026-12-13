import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import { Job } from "@/server/db/models/job";
import { JobMatch, type MatchAttrs, type MatchDoc } from "@/server/db/models/job-match";
import type { JobDoc } from "@/server/db/models/job";
import { STRONG_MATCH_SCORE } from "@/lib/constants";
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
  /** One-pass counts over the user's live matches (active job, not dismissed). */
  async liveStats(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    const [r] = await JobMatch.aggregate<{
      total: number;
      strong: number;
      fresh: number;
      saved: number;
      average: number;
      top: number;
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
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          strong: { $sum: { $cond: [{ $gte: ["$score", STRONG_MATCH_SCORE] }, 1, 0] } },
          fresh: { $sum: { $cond: [{ $eq: ["$status", "new"] }, 1, 0] } },
          saved: { $sum: { $cond: [{ $eq: ["$status", "saved"] }, 1, 0] } },
          average: { $avg: "$score" },
          top: { $max: "$score" },
        },
      },
    ]);
    return r ?? { total: 0, strong: 0, fresh: 0, saved: 0, average: null, top: null };
  },

  /** The jobs the user saved most recently (for the activity feed). */
  async recentSaved(userId: Types.ObjectId, limit: number) {
    await connectDB();
    return JobMatch.aggregate<{
      _id: Types.ObjectId;
      jobId: Types.ObjectId;
      updatedAt: Date;
      title: string;
      company: string;
    }>([
      { $match: { userId, status: "saved" } },
      { $sort: { updatedAt: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: Job.collection.name,
          localField: "jobId",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
      {
        $project: {
          jobId: 1,
          updatedAt: 1,
          title: "$job.title",
          company: "$job.company",
        },
      },
    ]);
  },

  /**
   * Recruiter view: how much seeker interest the given postings attract. The caller must pass
   * only job ids the recruiter owns. Returns counts only, never who the seekers are.
   */
  async interestForJobs(jobIds: Types.ObjectId[], limit: number) {
    if (jobIds.length === 0) return { matches: 0, strong: 0, top: [] };
    await connectDB();
    const [r] = await JobMatch.aggregate<{
      top: Array<{
        _id: Types.ObjectId;
        title: string;
        company: string;
        matches: number;
        strong: number;
      }>;
      totals: Array<{ matches: number; strong: number }>;
    }>([
      { $match: { jobId: { $in: jobIds }, status: { $ne: "dismissed" } } },
      {
        $group: {
          _id: "$jobId",
          matches: { $sum: 1 },
          strong: { $sum: { $cond: [{ $gte: ["$score", STRONG_MATCH_SCORE] }, 1, 0] } },
        },
      },
      {
        $lookup: {
          from: Job.collection.name,
          localField: "_id",
          foreignField: "_id",
          as: "job",
        },
      },
      { $unwind: "$job" },
      { $match: { "job.status": "active" } },
      {
        $facet: {
          top: [
            { $sort: { matches: -1, _id: 1 } },
            { $limit: limit },
            {
              $project: {
                matches: 1,
                strong: 1,
                title: "$job.title",
                company: "$job.company",
              },
            },
          ],
          totals: [
            {
              $group: {
                _id: null,
                matches: { $sum: "$matches" },
                strong: { $sum: "$strong" },
              },
            },
          ],
        },
      },
    ]);
    return {
      matches: r?.totals[0]?.matches ?? 0,
      strong: r?.totals[0]?.strong ?? 0,
      top: r?.top ?? [],
    };
  },
};
