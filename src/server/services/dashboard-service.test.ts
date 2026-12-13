import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYSIS_QUOTA, MATCH_QUOTA } from "@/lib/constants";

vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { dashboardService } = await import("./dashboard-service");
const { JobMatch } = await import("@/server/db/models/job-match");
const { Job } = await import("@/server/db/models/job");
const { Resume } = await import("@/server/db/models/resume");
const { ResumeAnalysis } = await import("@/server/db/models/resume-analysis");

let mongod: MongoMemoryServer;
const alice = new Types.ObjectId();
const bob = new Types.ObjectId();
const recruiter = new Types.ObjectId();

const mkResume = (userId: Types.ObjectId, title: string, isPrimary = true) =>
  Resume.create({
    userId,
    title,
    file: {
      storageKey: `k${title}`,
      originalName: "a.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1,
    },
    text: "text",
    textHash: `h${title}${Math.random()}`,
    wordCount: 1,
    isPrimary,
  });

const mkJob = (title: string, extra: object = {}) =>
  Job.create({
    source: "seed",
    postedBy: null,
    title,
    company: "Acme",
    location: "Remote",
    workMode: "remote",
    type: "full-time",
    description: "d",
    requirements: [],
    skills: [],
    status: "active",
    ...extra,
  });

const mkMatch = (
  userId: Types.ObjectId,
  resumeId: Types.ObjectId,
  jobId: Types.ObjectId,
  score: number,
  extra: object = {},
) =>
  JobMatch.create({
    userId,
    resumeId,
    jobId,
    score,
    similarity: 0.5,
    matchingVersion: "t",
    ...extra,
  });

const mkAnalysis = (
  userId: Types.ObjectId,
  resumeId: Types.ObjectId,
  overall: number,
  at: Date,
) =>
  ResumeAnalysis.create({
    userId,
    resumeId,
    status: "completed",
    model: "m",
    promptVersion: "p",
    scoringVersion: "s",
    score: { overall },
    createdAt: at,
    // createdAt is a timestamp field the schema types don't list; Mongoose honours it on create.
  } as Parameters<typeof ResumeAnalysis.create>[0] & { createdAt: Date });

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([JobMatch.init(), ResumeAnalysis.init()]);
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  await Promise.all([
    JobMatch.deleteMany({}),
    Job.deleteMany({}),
    Resume.deleteMany({}),
    ResumeAnalysis.deleteMany({}),
  ]);
});

describe("dashboardService.seeker", () => {
  it("is empty and safe for a brand-new user", async () => {
    const s = await dashboardService.seeker({ _id: alice });
    expect(s.resume).toBeNull();
    expect(s.matches).toEqual({
      total: 0,
      strong: 0,
      new: 0,
      saved: 0,
      average: null,
      top: null,
    });
    expect(s.topGaps).toEqual([]);
    expect(s.activity).toEqual([]);
    expect(s.usage.analyses).toEqual({ used: 0, limit: ANALYSIS_QUOTA.free });
  });

  it("counts only live matches (not dismissed, not closed jobs) for the primary resume", async () => {
    const r = await mkResume(alice, "Main");
    const [j1, j2, j3, j4, closed] = await Promise.all([
      mkJob("A"),
      mkJob("B"),
      mkJob("C"),
      mkJob("D"),
      mkJob("E", { status: "closed" }),
    ]);
    await mkMatch(alice, r._id, j1._id, 90);
    await mkMatch(alice, r._id, j2._id, 70, { status: "saved" });
    await mkMatch(alice, r._id, j3._id, 40);
    await mkMatch(alice, r._id, j4._id, 99, { status: "dismissed" });
    await mkMatch(alice, r._id, closed._id, 95);

    const { matches } = await dashboardService.seeker({ _id: alice });
    expect(matches).toEqual({
      total: 3,
      strong: 2,
      new: 2,
      saved: 1,
      average: 67,
      top: 90,
    });
  });

  it("never mixes in another user's data", async () => {
    const mine = await mkResume(alice, "Mine");
    const theirs = await mkResume(bob, "Theirs");
    const j = await mkJob("A");
    await mkMatch(bob, theirs._id, j._id, 95, { status: "saved" });
    await mkAnalysis(bob, theirs._id, 88, new Date());

    const s = await dashboardService.seeker({ _id: alice });
    expect(s.resume?.id).toBe(String(mine._id));
    expect(s.matches.total).toBe(0);
    expect(s.resume?.score).toBeNull();
    expect(s.activity.map((a) => a.kind)).toEqual(["resume_uploaded"]);
  });

  it("reports the latest score and its change since the previous analysis", async () => {
    const r = await mkResume(alice, "Main");
    await mkAnalysis(alice, r._id, 60, new Date("2026-01-01"));
    await mkAnalysis(alice, r._id, 72, new Date("2026-02-01"));
    const s = await dashboardService.seeker({ _id: alice });
    expect(s.resume).toMatchObject({ score: 72, scoreDelta: 12 });

    await ResumeAnalysis.deleteOne({ "score.overall": 60 });
    expect((await dashboardService.seeker({ _id: alice })).resume?.scoreDelta).toBeNull();
  });

  it("lists the most-requested missing skills", async () => {
    const r = await mkResume(alice, "Main");
    const [a, b, c] = await Promise.all([mkJob("A"), mkJob("B"), mkJob("C")]);
    await mkMatch(alice, r._id, a._id, 80, { missingSkills: ["Go", "Kubernetes"] });
    await mkMatch(alice, r._id, b._id, 70, { missingSkills: ["Kubernetes"] });
    await mkMatch(alice, r._id, c._id, 60, { missingSkills: ["Kubernetes", "Rust"] });
    const s = await dashboardService.seeker({ _id: alice });
    expect(s.topGaps[0]).toEqual({ skill: "Kubernetes", jobCount: 3 });
    expect(s.topGaps.length).toBeLessThanOrEqual(3);
  });

  it("merges uploads, analyses and saved jobs into a newest-first feed", async () => {
    const r = await mkResume(alice, "Main");
    const j = await mkJob("Frontend Dev");
    await Resume.collection.updateOne(
      { _id: r._id },
      { $set: { createdAt: new Date("2026-03-01") } },
    );
    await mkAnalysis(alice, r._id, 80, new Date("2026-03-02"));
    const m = await mkMatch(alice, r._id, j._id, 80, { status: "saved" });
    await JobMatch.collection.updateOne(
      { _id: m._id },
      { $set: { updatedAt: new Date("2026-03-03") } },
    );

    const { activity } = await dashboardService.seeker({ _id: alice });
    expect(activity.map((a) => a.kind)).toEqual([
      "job_saved",
      "resume_analyzed",
      "resume_uploaded",
    ]);
    expect(activity[0]).toMatchObject({
      detail: "Frontend Dev · Acme",
      href: `/jobs/${j._id}`,
    });
    expect(activity[1].title).toBe("Resume analyzed: 80/100");
  });

  it("reads usage for this month, and treats a stale period as zero", async () => {
    const now = new Date();
    const fresh = await dashboardService.seeker({
      _id: alice,
      plan: "pro",
      usage: {
        analysesThisMonth: 3,
        matchRunsThisMonth: 4,
        learningPlansThisMonth: 1,
        periodStart: now,
      },
    });
    expect(fresh.usage.analyses.used).toBe(3);
    expect(fresh.usage.matchRuns).toEqual({ used: 4, limit: MATCH_QUOTA.pro });

    const stale = await dashboardService.seeker({
      _id: alice,
      usage: { analysesThisMonth: 5, periodStart: new Date("2020-01-01") },
    });
    expect(stale.usage.analyses).toEqual({ used: 0, limit: ANALYSIS_QUOTA.free });
  });
});

describe("dashboardService.recruiter", () => {
  it("counts postings and seeker interest on active postings only", async () => {
    const r = await mkResume(alice, "Main");
    const r2 = await mkResume(bob, "Main");
    const [hot, quiet, closed, other] = await Promise.all([
      mkJob("Hot", { postedBy: recruiter }),
      mkJob("Quiet", { postedBy: recruiter }),
      mkJob("Closed", { postedBy: recruiter, status: "closed" }),
      mkJob("Other", { postedBy: new Types.ObjectId() }),
    ]);
    await mkMatch(alice, r._id, hot._id, 90);
    await mkMatch(bob, r2._id, hot._id, 50);
    await mkMatch(alice, r._id, quiet._id, 75);
    await mkMatch(bob, r2._id, quiet._id, 99, { status: "dismissed" });
    await mkMatch(alice, r._id, closed._id, 95);
    await mkMatch(alice, r._id, other._id, 95);

    const s = await dashboardService.recruiter(recruiter);
    expect(s.postings).toEqual({ total: 3, active: 2, closed: 1 });
    expect(s.interest.matches).toBe(3);
    expect(s.interest.strong).toBe(2);
    expect(s.interest.topPostings.map((p) => [p.title, p.matches])).toEqual([
      ["Hot", 2],
      ["Quiet", 1],
    ]);
  });

  it("is zeroed for a recruiter with no postings", async () => {
    const s = await dashboardService.recruiter(new Types.ObjectId());
    expect(s).toEqual({
      postings: { total: 0, active: 0, closed: 0 },
      interest: { matches: 0, strong: 0, topPostings: [] },
    });
  });
});
