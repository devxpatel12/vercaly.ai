import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLES, can, roleOf } from "./permissions";

describe("permissions", () => {
  it("job seekers: resumes, analysis, matches, skill gaps, browsing. No posting.", () => {
    for (const p of [
      "jobs:browse",
      "resumes:manage",
      "analysis:run",
      "matches:view",
      "skill-gaps:view",
    ] as const) {
      expect(can("job_seeker", p)).toBe(true);
    }
    expect(can("job_seeker", "jobs:post")).toBe(false);
  });

  it("recruiters: browsing and posting only", () => {
    expect(PERMISSIONS.filter((p) => can("recruiter", p)).sort()).toEqual([
      "jobs:browse",
      "jobs:post",
    ]);
  });

  it("every role can browse jobs", () => {
    for (const r of ROLES) expect(can(r, "jobs:browse")).toBe(true);
  });
});

describe("can with a missing role", () => {
  it("falls back to the default role instead of throwing", () => {
    // @ts-expect-error simulating stale/undefined data at runtime
    expect(can(undefined, "resumes:manage")).toBe(true);
    // @ts-expect-error simulating stale/undefined data at runtime
    expect(can(undefined, "jobs:post")).toBe(false);
  });
});

describe("roleOf", () => {
  it("defaults to job_seeker for users created before roles existed or with a bad value", () => {
    expect(roleOf({})).toBe("job_seeker");
    expect(roleOf({ role: null })).toBe("job_seeker");
    expect(roleOf({ role: "admin" })).toBe("job_seeker");
    expect(roleOf(undefined)).toBe("job_seeker");
  });
  it("returns a valid stored role", () => {
    expect(roleOf({ role: "recruiter" })).toBe("recruiter");
  });
});
