import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYSIS_QUOTA, ANALYSIS_STALE_MS } from "@/lib/constants";

const analyze = vi.fn();
vi.mock("@/server/ai/analyze-resume", async (orig) => ({
  ...(await orig<typeof import("@/server/ai/analyze-resume")>()),
  analyzeResumeText: analyze,
}));
vi.mock("@/server/ai/client", () => ({
  getModel: () => "test-model",
  getOpenAI: () => null,
}));
vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { analysisService } = await import("./analysis-service");
const { AiAnalysisError } = await import("@/server/ai/analyze-resume");
const { ResumeAnalysis } = await import("@/server/db/models/resume-analysis");
const { Resume } = await import("@/server/db/models/resume");
const { User } = await import("@/server/db/models/user");

let mongod: MongoMemoryServer;

const RESUME_TEXT = `Jane Doe
jane@example.com +1 555 123 4567
Experience
- Built a dashboard used by 10,000 users
- Reduced load time by 40%
Education
B.Sc. Computer Science
Skills
TypeScript, React, SQL`;

const aiOk = {
  model: "test-model",
  result: {
    summary: "Solid.",
    strengths: ["Quantified"],
    weaknesses: ["Short"],
    suggestions: [],
    extracted: {
      skills: ["TypeScript", "React", "SQL"],
      experienceYears: 2,
      education: [],
      titles: [],
    },
    atsIssues: [],
  },
  ratings: { structure: 80, content: 70, impact: 75 },
};

async function seed(name: string, plan: "free" | "pro" = "free") {
  const user = await User.create({
    clerkId: `clerk_${name}_${Math.random()}`,
    email: `${name}@x.test`,
    name,
    plan,
  });
  const resume = await Resume.create({
    userId: user._id,
    title: `${name}'s resume`,
    file: {
      storageKey: `k-${name}`,
      originalName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: 10,
    },
    text: RESUME_TEXT,
    textHash: `h-${name}-${Math.random()}`,
    wordCount: 30,
    isPrimary: true,
  });
  return {
    user: { _id: user._id as Types.ObjectId, plan: user.plan },
    resumeId: String(resume._id),
  };
}
const used = async (id: Types.ObjectId) =>
  (await User.findById(id).lean())!.usage!.analysesThisMonth;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await ResumeAnalysis.init();
  await User.init();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  analyze.mockReset();
  await Promise.all([
    ResumeAnalysis.deleteMany({}),
    Resume.deleteMany({}),
    User.deleteMany({}),
  ]);
});

describe("analysisService", () => {
  it("start → run → completed with a bounded score, and consumes one quota unit", async () => {
    analyze.mockResolvedValue(aiOk);
    const { user, resumeId } = await seed("alice");
    const { analysis, run } = await analysisService.start(user, resumeId);
    expect(run).toBe(true);
    expect(analysis.status).toBe("processing");

    await analysisService.run(user._id, analysis.id);
    const done = await analysisService.get(user._id, analysis.id);
    expect(done.status).toBe("completed");
    expect(done.score!.overall).toBeGreaterThan(0);
    expect(done.score!.overall).toBeLessThanOrEqual(100);
    expect(done.result!.extracted.skills).toContain("TypeScript");
    expect(await used(user._id)).toBe(1);
  });

  it("reuses a finished analysis for the same prompt/model/scoring version: no AI call, no quota", async () => {
    analyze.mockResolvedValue(aiOk);
    const { user, resumeId } = await seed("alice");
    const first = await analysisService.start(user, resumeId);
    await analysisService.run(user._id, first.analysis.id);

    const second = await analysisService.start(user, resumeId);
    expect(second.run).toBe(false);
    expect(second.analysis.id).toBe(first.analysis.id);
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(await used(user._id)).toBe(1);
  });

  it("refunds the quota and records a user-safe error when the AI fails, and allows a retry", async () => {
    analyze.mockRejectedValueOnce(
      new AiAnalysisError("raw secret detail", "The AI service is unavailable."),
    );
    const { user, resumeId } = await seed("alice");
    const { analysis } = await analysisService.start(user, resumeId);
    await analysisService.run(user._id, analysis.id);

    const failed = await analysisService.get(user._id, analysis.id);
    expect(failed.status).toBe("failed");
    expect(failed.error).toBe("The AI service is unavailable.");
    expect(JSON.stringify(failed)).not.toContain("secret");
    expect(await used(user._id)).toBe(0);

    analyze.mockResolvedValue(aiOk);
    const retry = await analysisService.start(user, resumeId);
    expect(retry.run).toBe(true);
  });

  it("is race-safe: concurrent starts create one analysis and consume one unit", async () => {
    // Pro: the quota must be larger than the number of racers, or a racer can be refused
    // for quota before the losers' refunds land, which would make this timing-dependent.
    const { user, resumeId } = await seed("alice", "pro");
    const results = await Promise.all(
      [1, 2, 3, 4].map(() => analysisService.start(user, resumeId)),
    );
    expect(results.filter((r) => r.run)).toHaveLength(1);
    expect(new Set(results.map((r) => r.analysis.id)).size).toBe(1);
    expect(await ResumeAnalysis.countDocuments({})).toBe(1);
    expect(await used(user._id)).toBe(1);
  });

  it("enforces the monthly quota per plan", async () => {
    const { user } = await seed("alice");
    await User.updateOne(
      { _id: user._id },
      { $set: { "usage.analysesThisMonth": ANALYSIS_QUOTA.free } },
    );
    const r = await Resume.findOne({ userId: user._id });
    await expect(analysisService.start(user, String(r!._id))).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
    expect(await ResumeAnalysis.countDocuments({})).toBe(0);
  });

  it("resets the quota when a new month starts", async () => {
    analyze.mockResolvedValue(aiOk);
    const { user, resumeId } = await seed("alice");
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          "usage.analysesThisMonth": ANALYSIS_QUOTA.free,
          "usage.periodStart": new Date("2020-01-15"),
        },
      },
    );
    const { run } = await analysisService.start(user, resumeId);
    expect(run).toBe(true);
    expect(await used(user._id)).toBe(1);
  });

  it("isolates users: bob can neither start nor read alice's analysis", async () => {
    analyze.mockResolvedValue(aiOk);
    const alice = await seed("alice");
    const bob = await seed("bob");
    const { analysis } = await analysisService.start(alice.user, alice.resumeId);
    await analysisService.run(alice.user._id, analysis.id);

    await expect(analysisService.start(bob.user, alice.resumeId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(analysisService.get(bob.user._id, analysis.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      analysisService.listForResume(bob.user._id, alice.resumeId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    // bob running alice's job id must be a no-op
    await analysisService.run(bob.user._id, analysis.id);
    expect(analyze).toHaveBeenCalledTimes(1);
  });

  it("fails and refunds an analysis stuck in processing past the stale window", async () => {
    const { user, resumeId } = await seed("alice");
    const { analysis } = await analysisService.start(user, resumeId);
    // createdAt is immutable through Mongoose, so age the record via the raw collection
    await ResumeAnalysis.collection.updateOne(
      { _id: new Types.ObjectId(analysis.id) },
      { $set: { createdAt: new Date(Date.now() - ANALYSIS_STALE_MS - 1000) } },
    );
    const got = await analysisService.get(user._id, analysis.id);
    expect(got.status).toBe("failed");
    expect(await used(user._id)).toBe(0);
    // polling again must not refund twice
    await analysisService.get(user._id, analysis.id);
    expect(await used(user._id)).toBe(0);
  });

  it("latestScores returns the newest completed score per resume", async () => {
    analyze.mockResolvedValue(aiOk);
    const { user, resumeId } = await seed("alice");
    const { analysis } = await analysisService.start(user, resumeId);
    await analysisService.run(user._id, analysis.id);
    const scores = await analysisService.latestScores(user._id, [
      new Types.ObjectId(resumeId),
    ]);
    expect(scores[resumeId]).toBeGreaterThan(0);
  });
  it("latestForUser returns the newest analysis per resume, only for that user", async () => {
    analyze.mockResolvedValue(aiOk);
    const a = await seed("alice");
    const b = await seed("bob");
    const second = await Resume.create({
      userId: a.user._id,
      title: "second",
      file: {
        storageKey: "k2",
        originalName: "b.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1,
      },
      text: RESUME_TEXT,
      textHash: `h2-${Math.random()}`,
      wordCount: 30,
    });

    // alice: an old failed run, then a newer completed one on resume 1; resume 2 never analyzed
    await ResumeAnalysis.create({
      resumeId: new Types.ObjectId(a.resumeId),
      userId: a.user._id,
      status: "failed",
      model: "old",
      promptVersion: "p",
      scoringVersion: "s",
      refunded: true,
      createdAt: new Date("2026-01-01"),
    } as never);
    const run = await analysisService.start(a.user, a.resumeId);
    await analysisService.run(a.user._id, run.analysis.id);
    const bobRun = await analysisService.start(b.user, b.resumeId);
    await analysisService.run(b.user._id, bobRun.analysis.id);

    const latest = await analysisService.latestForUser(a.user._id);
    expect(Object.keys(latest)).toEqual([a.resumeId]);
    expect(latest[a.resumeId]).toMatchObject({
      status: "completed",
      id: run.analysis.id,
    });
    expect(latest[String(second._id)]).toBeUndefined();
  });
});
