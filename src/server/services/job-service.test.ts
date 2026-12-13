import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_ACTIVE_POSTINGS_PER_USER } from "@/lib/constants";
import { createJobSchema, listJobsQuerySchema } from "@/lib/validations/job";

vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { jobService } = await import("./job-service");
const { Job } = await import("@/server/db/models/job");

let mongod: MongoMemoryServer;
const alice = new Types.ObjectId();
const bob = new Types.ObjectId();

const input = (over: object = {}) =>
  createJobSchema.parse({
    title: "Backend Engineer",
    company: "Northwind Labs",
    location: "Berlin, Germany",
    workMode: "hybrid",
    type: "full-time",
    description:
      "Design and build reliable APIs and data pipelines for our growing platform.",
    skills: ["node", "postgres"],
    ...over,
  });
const q = (o: Record<string, string> = {}) => listJobsQuerySchema.parse(o);

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Job.init();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  await Job.deleteMany({});
});

describe("jobService", () => {
  it("creates a job owned by the poster with normalized skills", async () => {
    const j = await jobService.create(alice, input());
    expect(j.isOwner).toBe(true);
    expect(j.skills).toEqual(["Node.js", "PostgreSQL"]);
    expect(j.status).toBe("active");
    expect(j.source).toBe("manual");
    expect((await jobService.get(bob, j.id)).isOwner).toBe(false);
  });

  it("searches by text (title weighted over description) and filters", async () => {
    await jobService.create(
      alice,
      input({
        title: "React Developer",
        skills: ["react"],
        workMode: "remote",
        location: "Remote, EU",
      }),
    );
    await jobService.create(
      alice,
      input({
        title: "Data Analyst",
        skills: ["sql", "excel"],
        type: "internship",
        description:
          "Analyze product data and build dashboards for the growth team using SQL.",
      }),
    );
    await jobService.create(
      bob,
      input({ title: "Go Engineer", skills: ["go"], location: "Austin, USA" }),
    );

    expect((await jobService.list(bob, q())).total).toBe(3);
    expect(
      (await jobService.list(bob, q({ q: "react" }))).items.map((j) => j.title),
    ).toEqual(["React Developer"]);
    expect((await jobService.list(bob, q({ type: "internship" }))).items).toHaveLength(1);
    expect((await jobService.list(bob, q({ workMode: "remote" }))).items).toHaveLength(1);
    expect((await jobService.list(bob, q({ location: "austin" }))).items[0].title).toBe(
      "Go Engineer",
    );
    expect((await jobService.list(bob, q({ skills: "SQL" }))).items[0].title).toBe(
      "Data Analyst",
    );
    expect((await jobService.list(bob, q({ skills: "go,react" }))).total).toBe(2);
  });

  it("treats regex metacharacters in filters literally (no regex injection)", async () => {
    await jobService.create(alice, input({ location: "Berlin, Germany" }));
    expect((await jobService.list(bob, q({ location: ".*" }))).total).toBe(0);
    expect((await jobService.list(bob, q({ skills: ".*" }))).total).toBe(0);
  });

  it("sorts by salary across currencies using approximate USD, with no-salary jobs last", async () => {
    await jobService.create(
      alice,
      input({
        title: "India role",
        salary: { min: 1_500_000, max: 2_000_000, currency: "INR" },
      }),
    ); // ≈ $24k
    await jobService.create(
      alice,
      input({ title: "UK role", salary: { min: 60000, max: 80000, currency: "GBP" } }),
    ); // ≈ $101k
    await jobService.create(
      alice,
      input({ title: "US role", salary: { min: 70000, max: 90000, currency: "USD" } }),
    ); // $90k
    await jobService.create(alice, input({ title: "Unlisted salary" }));
    const titles = (await jobService.list(bob, q({ sort: "salary" }))).items.map(
      (j) => j.title,
    );
    expect(titles).toEqual(["UK role", "US role", "India role", "Unlisted salary"]);
    // editing salary recomputes the sort key
    const [us] = (await jobService.list(alice, q({ q: "US" }))).items;
    await jobService.update(alice, us.id, {
      salary: { min: 200000, max: 300000, currency: "USD" },
    });
    expect((await jobService.list(bob, q({ sort: "salary" }))).items[0].title).toBe(
      "US role",
    );
  });

  it("paginates and reports totals", async () => {
    for (let i = 0; i < 12; i++)
      await jobService.create(i % 2 ? alice : bob, input({ title: `Engineer ${i}` }));
    const p1 = await jobService.list(alice, q({ pageSize: "5" }));
    const p3 = await jobService.list(alice, q({ pageSize: "5", page: "3" }));
    expect(p1).toMatchObject({ total: 12, pageCount: 3, page: 1 });
    expect(p1.items).toHaveLength(5);
    expect(p3.items).toHaveLength(2);
  });

  it("lets only the owner edit, close/reopen and delete; others get NOT_FOUND", async () => {
    const j = await jobService.create(alice, input());
    await expect(jobService.update(bob, j.id, { title: "Hacked" })).rejects.toMatchObject(
      { code: "NOT_FOUND" },
    );
    await expect(jobService.remove(bob, j.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect((await jobService.get(alice, j.id)).title).toBe("Backend Engineer");

    expect(
      (await jobService.update(alice, j.id, { title: "Staff Engineer" })).title,
    ).toBe("Staff Engineer");
    await jobService.remove(alice, j.id);
    await expect(jobService.get(alice, j.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("hides closed jobs from everyone but the owner, and from browse", async () => {
    const j = await jobService.create(alice, input());
    await jobService.update(alice, j.id, { status: "closed" });
    await expect(jobService.get(bob, j.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await jobService.get(alice, j.id)).status).toBe("closed");
    expect((await jobService.list(bob, q())).total).toBe(0);
    expect((await jobService.list(alice, q())).total).toBe(0); // browse = active only
    expect((await jobService.list(alice, q({ mine: "1" }))).total).toBe(1); // but mine shows it
    expect((await jobService.list(bob, q({ mine: "1" }))).total).toBe(0);
  });

  it("seeded jobs (no owner) are visible but immutable through the API", async () => {
    const seeded = await Job.create({
      source: "seed",
      externalId: "s1",
      postedBy: null,
      ...input(),
      skills: ["Go"],
    });
    expect((await jobService.get(alice, String(seeded._id))).isOwner).toBe(false);
    await expect(
      jobService.update(alice, String(seeded._id), { title: "x1" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(jobService.remove(alice, String(seeded._id))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await Job.countDocuments({})).toBe(1);
  });

  it("caps active postings per user, counting reopen too", async () => {
    for (let i = 0; i < MAX_ACTIVE_POSTINGS_PER_USER; i++)
      await jobService.create(alice, input({ title: `Job number ${i}` }));
    await expect(jobService.create(alice, input())).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await jobService.create(bob, input()); // other users unaffected

    const [first] = (await jobService.list(alice, q({ mine: "1", pageSize: "1" }))).items;
    await jobService.update(alice, first.id, { status: "closed" });
    const extra = await jobService.create(alice, input({ title: "Replacement job" }));
    await expect(
      jobService.update(alice, first.id, { status: "active" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(extra.status).toBe("active");
  });

  it("deleteAllForOwner removes only that user's postings", async () => {
    await jobService.create(alice, input());
    await jobService.create(bob, input());
    await jobService.deleteAllForOwner(alice);
    expect(await Job.countDocuments({})).toBe(1);
  });

  it("treats malformed ids as not found", async () => {
    await expect(jobService.get(alice, "nope")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
