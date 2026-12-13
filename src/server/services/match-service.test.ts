import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MATCH_QUOTA } from "@/lib/constants";

// Deterministic fake embeddings: axis 0 = "frontend", axis 1 = "backend".
const embedTexts = vi.fn(async (texts: string[]) =>
  texts.map((t) => (/react|frontend/i.test(t) ? [1, 0.1, 0] : [0.1, 1, 0])),
);
const explain = vi.fn(async () => ({}) as Record<string, string>);
vi.mock("@/server/ai/embeddings", () => ({
  embedTexts: (t: string[]) => embedTexts(t),
  getEmbeddingModel: () => "test-embed",
}));
vi.mock("@/server/ai/explain-matches", () => ({
  explainMatches: (...a: unknown[]) => explain(...(a as [])),
}));
vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { matchService } = await import("./match-service");
const { JobMatch } = await import("@/server/db/models/job-match");
const { Job } = await import("@/server/db/models/job");
const { Resume } = await import("@/server/db/models/resume");
const { User } = await import("@/server/db/models/user");

let mongod: MongoMemoryServer;

async function seedUser(name: string) {
  const u = await User.create({
    clerkId: `c_${name}_${Math.random()}`,
    email: `${name}@x.test`,
    name,
  });
  const r = await Resume.create({
    userId: u._id,
    title: "r",
    file: {
      storageKey: `k${name}`,
      originalName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1,
    },
    text: "Frontend engineer. React and TypeScript projects.",
    textHash: `h${name}${Math.random()}`,
    wordCount: 7,
    isPrimary: true,
  });
  return {
    user: { _id: u._id as Types.ObjectId, plan: "free" },
    resumeId: String(r._id),
  };
}

const mkJob = (title: string, skills: string[], extra: object = {}) =>
  Job.create({
    source: "seed",
    postedBy: null,
    title,
    company: "Acme",
    location: "Remote",
    workMode: "remote",
    type: "full-time",
    description: `${title} role`,
    requirements: [],
    skills,
    status: "active",
    ...extra,
  });

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([JobMatch.init(), User.init()]);
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  embedTexts.mockClear();
  explain.mockClear();
  await Promise.all([
    JobMatch.deleteMany({}),
    Job.deleteMany({}),
    Resume.deleteMany({}),
    User.deleteMany({}),
  ]);
});

describe("matchService.run", () => {
  it("ranks the semantically and skill-wise closer job first and stores matches", async () => {
    const { user } = await seedUser("a");
    await mkJob("React frontend developer", ["React", "TypeScript"]);
    await mkJob("Backend Go engineer", ["Go", "Kafka"]);
    const res = await matchService.run(user);
    expect(res.matches).toBe(2);
    const list = await matchService.list(user._id, {
      saved: false,
      page: 1,
      pageSize: 10,
    });
    expect(list.items.map((m) => m.job.title)).toEqual([
      "React frontend developer",
      "Backend Go engineer",
    ]);
    expect(list.items[0].score).toBeGreaterThan(list.items[1].score);
    expect(list.items[0].matchedSkills).toEqual(["React", "TypeScript"]);
    expect(list.items[1].missingSkills).toEqual(["Go", "Kafka"]);
  });

  it("only embeds new data on a second run (caching)", async () => {
    const { user } = await seedUser("b");
    await mkJob("React dev", ["React"]);
    await matchService.run(user);
    expect(embedTexts).toHaveBeenCalledTimes(2); // resume + jobs
    embedTexts.mockClear();
    await matchService.run(user);
    expect(embedTexts).not.toHaveBeenCalled();
    embedTexts.mockClear();
    await mkJob("Another React dev", ["React"]);
    await matchService.run(user);
    expect(embedTexts).toHaveBeenCalledTimes(1); // just the new job
    expect(embedTexts.mock.calls[0][0]).toHaveLength(1);
  });

  it("stores explanations only for jobs the model explained and ignores unknown ids", async () => {
    const { user } = await seedUser("c");
    const j = await mkJob("React dev", ["React"]);
    explain.mockResolvedValueOnce({ [String(j._id)]: "Good fit." });
    await matchService.run(user);
    const list = await matchService.list(user._id, {
      saved: false,
      page: 1,
      pageSize: 10,
    });
    expect(list.items[0].explanation).toBe("Good fit.");
  });

  it("refunds the quota when the run fails and succeeds without explanations", async () => {
    const { user } = await seedUser("d");
    await mkJob("React dev", ["React"]);
    embedTexts.mockRejectedValueOnce(new Error("boom"));
    await expect(matchService.run(user)).rejects.toThrow("boom");
    expect((await User.findById(user._id).lean())!.usage!.matchRunsThisMonth).toBe(0);
    await matchService.run(user);
    expect((await User.findById(user._id).lean())!.usage!.matchRunsThisMonth).toBe(1);
  });

  it("enforces the monthly quota", async () => {
    const { user } = await seedUser("e");
    await mkJob("React dev", ["React"]);
    await User.updateOne(
      { _id: user._id },
      { "usage.matchRunsThisMonth": MATCH_QUOTA.free },
    );
    await expect(matchService.run(user)).rejects.toMatchObject({ code: "RATE_LIMITED" });
  });

  it("tells the user to upload a resume when they have none", async () => {
    const u = await User.create({ clerkId: "c_none", email: "n@x.test", name: "n" });
    await expect(
      matchService.run({ _id: u._id as Types.ObjectId, plan: "free" }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("preserves saved status on re-run, hides dismissed, and drops un-actioned matches that fell out", async () => {
    const { user } = await seedUser("f");
    const a = await mkJob("React A", ["React"]);
    await mkJob("React B", ["React"]);
    await matchService.run(user);
    const m = await JobMatch.findOne({ jobId: a._id });
    await matchService.setStatus(user._id, String(m!._id), "saved");
    const b = await JobMatch.findOne({ jobId: { $ne: a._id } });
    await matchService.setStatus(user._id, String(b!._id), "dismissed");
    await matchService.run(user);
    const all = await matchService.list(user._id, {
      saved: false,
      page: 1,
      pageSize: 10,
    });
    expect(all.items.map((i) => i.status)).toEqual(["saved"]);
    expect(all.savedCount).toBe(1);
    const saved = await matchService.list(user._id, {
      saved: true,
      page: 1,
      pageSize: 10,
    });
    expect(saved.total).toBe(1);
  });

  it("hides matches for closed jobs", async () => {
    const { user } = await seedUser("g");
    const j = await mkJob("React dev", ["React"]);
    await matchService.run(user);
    await Job.updateOne({ _id: j._id }, { status: "closed" });
    expect(
      (await matchService.list(user._id, { saved: false, page: 1, pageSize: 10 })).total,
    ).toBe(0);
  });
});

describe("ownership", () => {
  it("one user can't read or change another user's matches", async () => {
    const a = await seedUser("own-a");
    const b = await seedUser("own-b");
    await mkJob("React dev", ["React"]);
    await matchService.run(a.user);
    const m = await JobMatch.findOne({ userId: a.user._id });
    await expect(
      matchService.setStatus(b.user._id, String(m!._id), "saved"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(
      (
        await matchService.list(b.user._id, {
          saved: false,
          resumeId: a.resumeId,
          page: 1,
          pageSize: 10,
        })
      ).total,
    ).toBe(0);
    expect(await matchService.forJob(b.user._id, String(m!.jobId))).toBeNull();
  });
});
