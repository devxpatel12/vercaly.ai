import "server-only";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import {
  Resume,
  type ResumeAttrs,
  type ResumeDoc,
  type ResumeSummaryDoc,
} from "@/server/db/models/resume";

// Mongoose lean() results do not type timestamps; this module is the single place we assert them.
const asDoc = (x: unknown) => x as ResumeDoc | null;
const asSummary = (x: unknown) => x as ResumeSummaryDoc | null;

type NewResume = ResumeAttrs;

const oid = (id: string) => (Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null);

/** Every read/write is scoped by userId: a resume can never be reached by another user. */
export const resumeRepository = {
  async listForUser(userId: Types.ObjectId) {
    await connectDB();
    return (await Resume.find({ userId }, { text: 0 })
      .sort({ createdAt: -1 })
      .lean()) as unknown as ResumeSummaryDoc[];
  },

  async countForUser(userId: Types.ObjectId) {
    await connectDB();
    return Resume.countDocuments({ userId });
  },

  async findByIdForUser(userId: Types.ObjectId, id: string) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return asDoc(await Resume.findOne({ _id, userId }).lean());
  },

  async existsByHash(userId: Types.ObjectId, textHash: string) {
    await connectDB();
    return (await Resume.exists({ userId, textHash })) !== null;
  },

  async create(data: NewResume) {
    await connectDB();
    const doc = await Resume.create(data);
    return doc.toObject() as unknown as ResumeDoc;
  },

  async updateTitle(userId: Types.ObjectId, id: string, title: string) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return asSummary(
      await Resume.findOneAndUpdate(
        { _id, userId },
        { $set: { title } },
        { returnDocument: "after", lean: true },
      ),
    );
  },

  async setPrimary(userId: Types.ObjectId, id: string) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    const target = await Resume.findOne({ _id, userId }, { _id: 1 }).lean();
    if (!target) return null;
    await Resume.updateMany(
      { userId, _id: { $ne: _id } },
      { $set: { isPrimary: false } },
    );
    return asSummary(
      await Resume.findOneAndUpdate(
        { _id, userId },
        { $set: { isPrimary: true } },
        { returnDocument: "after", lean: true },
      ),
    );
  },

  async deleteByIdForUser(userId: Types.ObjectId, id: string) {
    const _id = oid(id);
    if (!_id) return;
    await connectDB();
    await Resume.deleteOne({ _id, userId });
  },

  async latestForUser(userId: Types.ObjectId) {
    await connectDB();
    return asSummary(
      await Resume.findOne({ userId }, { text: 0 }).sort({ createdAt: -1 }).lean(),
    );
  },

  async markPrimary(userId: Types.ObjectId, id: Types.ObjectId) {
    await connectDB();
    await Resume.updateOne({ _id: id, userId }, { $set: { isPrimary: true } });
  },

  async storageKeysForUser(userId: Types.ObjectId) {
    await connectDB();
    const rows = await Resume.find({ userId }, { "file.storageKey": 1 }).lean();
    return rows.map((r) => r.file.storageKey);
  },

  async deleteAllForUser(userId: Types.ObjectId) {
    await connectDB();
    await Resume.deleteMany({ userId });
  },

  /** The user's primary resume (or their newest one if none is flagged). */
  async findPrimary(userId: Types.ObjectId) {
    await connectDB();
    const r =
      (await Resume.findOne({ userId, isPrimary: true }).lean()) ??
      (await Resume.findOne({ userId }).sort({ createdAt: -1 }).lean());
    return asDoc(r);
  },

  async getEmbedding(userId: Types.ObjectId, id: Types.ObjectId) {
    await connectDB();
    return (await Resume.findOne(
      { _id: id, userId },
      { embedding: 1, embeddingModel: 1, embeddingHash: 1 },
    )
      .select("+embedding")
      .lean()) as {
      embedding?: number[];
      embeddingModel?: string;
      embeddingHash?: string;
    } | null;
  },

  async setEmbedding(
    userId: Types.ObjectId,
    id: Types.ObjectId,
    v: { embedding: number[]; embeddingModel: string; embeddingHash: string },
  ) {
    await connectDB();
    await Resume.updateOne({ _id: id, userId }, { $set: v }, { timestamps: false });
  },
};
