import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LEARNING_PLAN_QUOTA } from "@/lib/constants";

const generate = vi.fn();
vi.mock("@/server/ai/learning-plan", () => ({
  generateLearningPlan: (...a: unknown[]) => generate(...(a as [])),
}));
vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { skillGapService } = await import("./skill-gap-service");
const { JobMatch } = await import("@/server/db/models/job-match");
const { LearningPlan } = await import("@/server/db/models/learning-plan");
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
    text: "x",
    textHash: `h${name}${Math.random()}`,
    wordCount: 1,
    isPrimary: true,
  });
  return { user: { _id: u._id as Types.ObjectId, plan: "free" }, resume: r };
}

async function addMatch(
  user: Types.ObjectId,
  resume: Types.ObjectId,
  title: string,
  score: number,
  matched: string[],
  missing: string[],
  opts: { status?: "new" | "saved" | "dismissed"; closed?: boolean } = {},
) {
  const job = await Job.create({
    source: "seed",
    postedBy: null,
    title,
    company: "Acme",
    location: "Remote",
    workMode: "remote",
    type: "full-time",
    description: "d",
    requirements: [],
    skills: [...matched, ...missing],
    status: opts.closed ? "closed" : "active",
  });
  await JobMatch.create({
    userId: user,
    resumeId: resume,
    jobId: job._id,
    score,
    similarity: 0.4,
    matchedSkills: matched,
    missingSkills: missing,
    status: opts.status ?? "new",
    matchingVersion: "v1",
  });
}

const planOut = (skills: string[]) => ({
  model: "m",
  items: skills.map((skill) => ({
    skill,
    whyItMatters: "w",
    steps: ["a", "b", "c"],
    projectIdea: "p",
    estimatedWeeks: 4,
  })),
});

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([JobMatch.init(), LearningPlan.init(), User.init()]);
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  generate.mockReset();
  await Promise.all([
    JobMatch.deleteMany({}),
    LearningPlan.deleteMany({}),
    Job.deleteMany({}),
    Resume.deleteMany({}),
    User.deleteMany({}),
  ]);
});

describe("skillGapService.get", () => {
  it("ranks missing skills by how many matched jobs ask for them", async () => {
    const { user, resume } = await seedUser("a");
    await addMatch(user._id, resume._id, "J1", 80, ["React"], ["Docker", "Kubernetes"]);
    await addMatch(user._id, resume._id, "J2", 70, ["React"], ["Docker"]);
    await addMatch(user._id, resume._id, "J3", 60, [], ["Docker", "Go"]);
    const r = await skillGapService.get(user._id);
    expect(r.jobsConsidered).toBe(3);
    expect(r.gaps.map((g) => [g.skill, g.jobCount, g.share])).toEqual([
      ["Docker", 3, 100],
      ["Kubernetes", 1, 33], // ties break toward the better-scoring job
      ["Go", 1, 33],
    ]);
    expect(r.gaps[0].exampleJobs.map((j) => j.title)).toEqual(["J1", "J2", "J3"]); // best score first
    expect(r.strengths).toEqual([{ skill: "React", jobCount: 2 }]);
  });

  it("ignores dismissed matches and closed jobs", async () => {
    const { user, resume } = await seedUser("b");
    await addMatch(user._id, resume._id, "J1", 80, [], ["Go"]);
    await addMatch(user._id, resume._id, "J2", 80, [], ["Rust"], { status: "dismissed" });
    await addMatch(user._id, resume._id, "J3", 80, [], ["Elixir"], { closed: true });
    const r = await skillGapService.get(user._id);
    expect(r.gaps.map((g) => g.skill)).toEqual(["Go"]);
    expect(r.jobsConsidered).toBe(1);
  });

  it("returns an empty report with no resume, and isolates users", async () => {
    const empty = await User.create({ clerkId: "c_e", email: "e@x.test", name: "e" });
    expect((await skillGapService.get(empty._id as Types.ObjectId)).gaps).toEqual([]);
    const a = await seedUser("own-a");
    const b = await seedUser("own-b");
    await addMatch(a.user._id, a.resume._id, "J1", 80, [], ["Go"]);
    expect((await skillGapService.get(b.user._id)).gaps).toEqual([]);
    await expect(
      skillGapService.get(b.user._id, String(a.resume._id)),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("skillGapService.generatePlan", () => {
  it("generates, stores, and reuses the plan without spending quota again", async () => {
    const { user, resume } = await seedUser("c");
    await addMatch(user._id, resume._id, "J1", 80, ["React"], ["Docker", "Go"]);
    generate.mockResolvedValue(planOut(["Docker", "Go"]));
    const p1 = await skillGapService.generatePlan(user);
    expect(p1.items.map((i) => i.skill)).toEqual(["Docker", "Go"]);
    expect(p1.upToDate).toBe(true);
    await skillGapService.generatePlan(user);
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await User.findById(user._id).lean())!.usage!.learningPlansThisMonth).toBe(1);
    expect((await skillGapService.get(user._id)).plan?.upToDate).toBe(true);
  });

  it("marks the plan out of date when the gaps change, and regenerates", async () => {
    const { user, resume } = await seedUser("d");
    await addMatch(user._id, resume._id, "J1", 80, [], ["Docker"]);
    generate.mockResolvedValue(planOut(["Docker"]));
    await skillGapService.generatePlan(user);
    await addMatch(user._id, resume._id, "J2", 90, [], ["Go", "Go2"]);
    expect((await skillGapService.get(user._id)).plan?.upToDate).toBe(false);
    generate.mockResolvedValue(planOut(["Docker", "Go", "Go2"]));
    await skillGapService.generatePlan(user);
    expect(generate).toHaveBeenCalledTimes(2);
    expect(await LearningPlan.countDocuments({})).toBe(1); // replaced, not duplicated
  });

  it("refunds quota on AI failure and enforces the monthly limit", async () => {
    const { user, resume } = await seedUser("e");
    await addMatch(user._id, resume._id, "J1", 80, [], ["Docker"]);
    generate.mockRejectedValueOnce(new Error("boom"));
    await expect(skillGapService.generatePlan(user)).rejects.toThrow("boom");
    expect((await User.findById(user._id).lean())!.usage!.learningPlansThisMonth).toBe(0);
    await User.updateOne(
      { _id: user._id },
      { "usage.learningPlansThisMonth": LEARNING_PLAN_QUOTA.free },
    );
    await expect(skillGapService.generatePlan(user)).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("explains when there is nothing to plan", async () => {
    const { user } = await seedUser("f");
    await expect(skillGapService.generatePlan(user)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect(generate).not.toHaveBeenCalled();
  });
});
