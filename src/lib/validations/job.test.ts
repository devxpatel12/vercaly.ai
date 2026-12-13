import { describe, expect, it } from "vitest";
import { createJobSchema, listJobsQuerySchema, updateJobSchema } from "./job";

const valid = {
  title: "Frontend Developer",
  company: "Northwind Labs",
  location: "Berlin, Germany",
  workMode: "hybrid",
  type: "full-time",
  description:
    "Build accessible user interfaces with React and TypeScript for our customers.",
};

describe("createJobSchema", () => {
  it("applies defaults and normalizes skills", () => {
    const j = createJobSchema.parse({ ...valid, skills: ["js", "JavaScript", "react"] });
    expect(j.skills).toEqual(["JavaScript", "React"]);
    expect(j.salary).toBeNull();
    expect(j.applyUrl).toBeNull();
    expect(j.requirements).toEqual([]);
  });

  it("rejects non-http(s) apply URLs (XSS vector)", () => {
    for (const bad of [
      "javascript:alert(1)",
      "data:text/html,x",
      "ftp://x.test",
      "not a url",
    ]) {
      expect(createJobSchema.safeParse({ ...valid, applyUrl: bad }).success).toBe(false);
    }
    expect(
      createJobSchema.safeParse({ ...valid, applyUrl: "https://careers.example.com/1" })
        .success,
    ).toBe(true);
  });

  it("rejects inverted salary ranges and unknown fields (no setting postedBy/status/source)", () => {
    expect(
      createJobSchema.safeParse({
        ...valid,
        salary: { min: 90, max: 50, currency: "USD" },
      }).success,
    ).toBe(false);
    expect(createJobSchema.safeParse({ ...valid, postedBy: "x" }).success).toBe(false);
    expect(createJobSchema.safeParse({ ...valid, source: "seed" }).success).toBe(false);
    expect(createJobSchema.safeParse({ ...valid, status: "closed" }).success).toBe(false);
  });

  it("enforces required fields and bounds", () => {
    expect(createJobSchema.safeParse({ ...valid, title: "a" }).success).toBe(false);
    expect(
      createJobSchema.safeParse({ ...valid, description: "too short" }).success,
    ).toBe(false);
    expect(createJobSchema.safeParse({ ...valid, workMode: "moon" }).success).toBe(false);
  });
});

describe("updateJobSchema", () => {
  it("allows partial updates incl. status, but not empty or unknown", () => {
    expect(updateJobSchema.parse({ status: "closed" })).toEqual({ status: "closed" });
    expect(updateJobSchema.safeParse({}).success).toBe(false);
    expect(updateJobSchema.safeParse({ postedBy: "x" }).success).toBe(false);
  });
});

describe("listJobsQuerySchema", () => {
  it("treats empty params as absent and applies defaults", () => {
    const q = listJobsQuerySchema.parse({ q: "", type: "", page: "", skills: "" });
    expect(q).toMatchObject({
      page: 1,
      pageSize: 10,
      sort: "newest",
      mine: false,
      skills: [],
    });
    expect(q.q).toBeUndefined();
    expect(q.type).toBeUndefined();
  });
  it("parses csv skills, mine and bounds page size", () => {
    const q = listJobsQuerySchema.parse({
      skills: "js, react ,",
      mine: "1",
      pageSize: "20",
    });
    expect(q.skills).toEqual(["js", "react"]);
    expect(q.mine).toBe(true);
    expect(listJobsQuerySchema.safeParse({ pageSize: "500" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({ type: "bogus" }).success).toBe(false);
  });
});
