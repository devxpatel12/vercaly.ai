import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import {
  ResumeAnalysis,
  type AnalysisAttrs,
  type AnalysisDoc,
} from "@/server/db/models/resume-analysis";

const oid = (id: string) => (Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null);
// lean() results don't type timestamps; asserted once, here.
const asDoc = (x: unknown) => x as AnalysisDoc | null;

/** All reads/writes are scoped by userId. */
export const analysisRepository = {
  async create(data: Omit<AnalysisAttrs, "refunded">) {
    await connectDB();
    const doc = await ResumeAnalysis.create({ ...data, refunded: false });
    return doc.toObject() as unknown as AnalysisDoc;
  },

  async findByIdForUser(userId: Types.ObjectId, id: string) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return asDoc(await ResumeAnalysis.findOne({ _id, userId }).lean());
  },

  async findProcessing(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    return asDoc(
      await ResumeAnalysis.findOne({ userId, resumeId, status: "processing" }).lean(),
    );
  },

  /** A finished analysis for this exact prompt+model+scoring version: reusable without calling AI. */
  async findReusable(
    userId: Types.ObjectId,
    resumeId: Types.ObjectId,
    v: { model: string; promptVersion: string; scoringVersion: string },
  ) {
    await connectDB();
    return asDoc(
      await ResumeAnalysis.findOne({ userId, resumeId, status: "completed", ...v })
        .sort({ createdAt: -1 })
        .lean(),
    );
  },

  async latestCompleted(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    return asDoc(
      await ResumeAnalysis.findOne({ userId, resumeId, status: "completed" })
        .sort({ createdAt: -1 })
        .lean(),
    );
  },

  async latestForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    return asDoc(
      await ResumeAnalysis.findOne({ userId, resumeId }).sort({ createdAt: -1 }).lean(),
    );
  },

  /** The newest analysis (any status) for each of the user's resumes, in one query. */
  async latestPerResume(userId: Types.ObjectId) {
    await connectDB();
    return ResumeAnalysis.aggregate<AnalysisDoc>([
      { $match: { userId } },
      { $sort: { createdAt: -1 } },
      { $group: { _id: "$resumeId", doc: { $first: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$doc" } },
    ]);
  },

  async listForResume(userId: Types.ObjectId, resumeId: Types.ObjectId, limit = 10) {
    await connectDB();
    return (await ResumeAnalysis.find({ userId, resumeId }, { result: 0 })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()) as unknown as AnalysisDoc[];
  },

  async complete(
    id: Types.ObjectId,
    userId: Types.ObjectId,
    data: Pick<AnalysisAttrs, "result" | "score" | "model">,
  ) {
    await connectDB();
    return ResumeAnalysis.updateOne(
      { _id: id, userId, status: "processing" },
      { $set: { ...data, status: "completed" } },
    );
  },

  /** Marks failed once; returns true only for the call that flipped the state (so refunds happen once). */
  async fail(
    id: Types.ObjectId,
    userId: Types.ObjectId,
    error: string,
  ): Promise<boolean> {
    await connectDB();
    const r = await ResumeAnalysis.updateOne(
      { _id: id, userId, status: "processing" },
      { $set: { status: "failed", error, refunded: true } },
    );
    return r.modifiedCount === 1;
  },

  /** Newest completed score per resume, for list badges. */
  async latestScores(userId: Types.ObjectId, resumeIds: Types.ObjectId[]) {
    if (resumeIds.length === 0) return {} as Record<string, number>;
    await connectDB();
    const rows = await ResumeAnalysis.aggregate<{ _id: Types.ObjectId; overall: number }>(
      [
        { $match: { userId, resumeId: { $in: resumeIds }, status: "completed" } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: "$resumeId", overall: { $first: "$score.overall" } } },
      ],
    );
    return Object.fromEntries(rows.map((r) => [String(r._id), r.overall]));
  },

  /** Newest completed analyses across all resumes (score only: no result payload). */
  async recentCompleted(userId: Types.ObjectId, limit: number) {
    await connectDB();
    return (await ResumeAnalysis.find(
      { userId, status: "completed" },
      { resumeId: 1, "score.overall": 1, createdAt: 1 },
    )
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean()) as unknown as Array<
      Pick<AnalysisDoc, "_id" | "resumeId" | "createdAt"> & {
        score?: { overall: number };
      }
    >;
  },

  async deleteAllForResume(userId: Types.ObjectId, resumeId: Types.ObjectId) {
    await connectDB();
    await ResumeAnalysis.deleteMany({ userId, resumeId });
  },

  async deleteAllForUser(userId: Types.ObjectId) {
    await connectDB();
    await ResumeAnalysis.deleteMany({ userId });
  },
};
