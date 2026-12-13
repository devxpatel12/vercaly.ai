import { describe, expect, it } from "vitest";
import { updateMeSchema } from "./profile";

describe("updateMeSchema", () => {
  it("accepts a partial update", () => {
    expect(updateMeSchema.parse({ headline: "  Hi  " })).toEqual({ headline: "Hi" });
  });
  it("rejects unknown keys so clients cannot set plan/usage/clerkId", () => {
    expect(() => updateMeSchema.parse({ plan: "pro" })).toThrow();
    expect(() => updateMeSchema.parse({ clerkId: "x" })).toThrow();
  });
  it("rejects invalid enum values and oversize lists", () => {
    expect(() => updateMeSchema.parse({ experienceLevel: "wizard" })).toThrow();
    expect(() => updateMeSchema.parse({ skills: Array(51).fill("a") })).toThrow();
  });
  it("only allows completeOnboarding to be true", () => {
    expect(() => updateMeSchema.parse({ completeOnboarding: false })).toThrow();
    expect(updateMeSchema.parse({ completeOnboarding: true })).toEqual({
      completeOnboarding: true,
    });
  });
  it("accepts only known roles", () => {
    expect(updateMeSchema.parse({ role: "recruiter" })).toEqual({ role: "recruiter" });
    expect(() => updateMeSchema.parse({ role: "admin" })).toThrow();
  });
});
