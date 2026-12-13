import "server-only";
import { Types, type QueryFilter } from "mongoose";
import { connectDB } from "@/server/db/connect";
import { Job, type JobAttrs, type JobDoc } from "@/server/db/models/job";
import type { ListJobsQuery } from "@/lib/validations/job";

const oid = (id: string) => (Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null);
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const asDoc = (x: unknown) => x as JobDoc | null;

export const jobRepository = {
  /**
   * Browse = active jobs (anyone signed in). `mine` = every job the viewer posted,
   * including closed ones. Other users' closed jobs are never returned.
   */
  async search(viewerId: Types.ObjectId, query: ListJobsQuery) {
    await connectDB();
    const filter: QueryFilter<JobAttrs> = query.mine
      ? { postedBy: viewerId }
      : { status: "active" };
    if (query.q) filter.$text = { $search: query.q };
    if (query.type) filter.type = query.type;
    if (query.workMode) filter.workMode = query.workMode;
    if (query.location)
      filter.location = { $regex: escapeRegex(query.location), $options: "i" };
    if (query.skills.length) {
      filter.skills = {
        $in: query.skills.map((s) => new RegExp(`^${escapeRegex(s)}$`, "i")),
      };
    }

    const sort: Record<string, 1 | -1 | { $meta: "textScore" }> =
      query.sort === "salary"
        ? { salaryUsdMax: -1, postedAt: -1 }
        : query.q
          ? { score: { $meta: "textScore" }, postedAt: -1 }
          : { postedAt: -1 };

    const projection = query.q ? { score: { $meta: "textScore" } } : undefined;
    const [items, total] = await Promise.all([
      Job.find(filter, projection)
        .sort(sort)
        .skip((query.page - 1) * query.pageSize)
        .limit(query.pageSize)
        .lean(),
      Job.countDocuments(filter),
    ]);
    return { items: items as unknown as JobDoc[], total };
  },

  async findById(id: string) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return asDoc(await Job.findById(_id).lean());
  },

  async create(
    data: Omit<JobAttrs, "postedAt" | "status" | "source" | "postedBy"> & {
      postedBy: Types.ObjectId;
    },
  ) {
    await connectDB();
    const doc = await Job.create({
      ...data,
      source: "manual",
      status: "active",
      postedAt: new Date(),
    });
    return doc.toObject() as unknown as JobDoc;
  },

  /** Owner-scoped: matches only when the viewer posted the job. */
  async updateForOwner(ownerId: Types.ObjectId, id: string, set: Partial<JobAttrs>) {
    const _id = oid(id);
    if (!_id) return null;
    await connectDB();
    return asDoc(
      await Job.findOneAndUpdate(
        { _id, postedBy: ownerId },
        { $set: set },
        { returnDocument: "after", lean: true },
      ),
    );
  },

  async deleteForOwner(ownerId: Types.ObjectId, id: string) {
    const _id = oid(id);
    if (!_id) return false;
    await connectDB();
    return (await Job.deleteOne({ _id, postedBy: ownerId })).deletedCount === 1;
  },

  async countActiveForOwner(ownerId: Types.ObjectId) {
    await connectDB();
    return Job.countDocuments({ postedBy: ownerId, status: "active" });
  },

  async idsForOwner(ownerId: Types.ObjectId) {
    await connectDB();
    return (await Job.find({ postedBy: ownerId }, { _id: 1 }).lean()).map(
      (j) => j._id as Types.ObjectId,
    );
  },

  async deleteAllForOwner(ownerId: Types.ObjectId) {
    await connectDB();
    await Job.deleteMany({ postedBy: ownerId });
  },

  async countActive() {
    await connectDB();
    return Job.countDocuments({ status: "active" });
  },

  /** Newest active jobs with their embeddings, for similarity ranking. */
  async activeCandidates(limit: number) {
    await connectDB();
    return (await Job.find(
      { status: "active" },
      "title company skills postedAt updatedAt embedding embeddingModel embeddingSource",
    )
      .select("+embedding")
      .sort({ postedAt: -1 })
      .limit(limit)
      .lean()) as unknown as Array<
      Pick<JobDoc, "_id" | "title" | "company" | "skills" | "postedAt" | "updatedAt"> & {
        embedding?: number[];
        embeddingModel?: string;
        embeddingSource?: Date;
      }
    >;
  },

  async findManyFull(ids: Types.ObjectId[]) {
    await connectDB();
    return (await Job.find({ _id: { $in: ids } }).lean()) as unknown as JobDoc[];
  },

  /** `timestamps: false` so saving an embedding doesn't bump updatedAt (which marks it stale). */
  async setEmbeddings(
    items: Array<{
      id: Types.ObjectId;
      embedding: number[];
      model: string;
      source: Date;
    }>,
  ) {
    await connectDB();
    await Promise.all(
      items.map((i) =>
        Job.updateOne(
          { _id: i.id },
          {
            $set: {
              embedding: i.embedding,
              embeddingModel: i.model,
              embeddingSource: i.source,
            },
          },
          { timestamps: false },
        ),
      ),
    );
  },
};
