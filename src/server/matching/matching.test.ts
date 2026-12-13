import { describe, expect, it } from "vitest";
import { computeMatch, cosine, similarityToUnit } from "./index";

describe("cosine", () => {
  it("is 1 for identical, 0 for orthogonal, and scale-invariant", () => {
    expect(cosine([1, 2, 3], [1, 2, 3])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([1, 2], [10, 20])).toBeCloseTo(1);
  });
  it("handles zero vectors without NaN", () => {
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });
});

describe("similarityToUnit", () => {
  it("stretches the typical embedding band to 0..1 and clamps", () => {
    expect(similarityToUnit(0.05)).toBe(0);
    expect(similarityToUnit(0.35)).toBeCloseTo(0.5);
    expect(similarityToUnit(0.9)).toBe(1);
  });
});

describe("computeMatch", () => {
  it("matches skills through normalization (JS ≡ JavaScript) and lists the gaps", () => {
    const m = computeMatch(
      0.4,
      ["js", "react", "git"],
      ["JavaScript", "React", "TypeScript", "SQL"],
    );
    expect(m.matchedSkills).toEqual(["JavaScript", "React"]);
    expect(m.missingSkills).toEqual(["TypeScript", "SQL"]);
  });

  it("blends 55% similarity and 45% coverage", () => {
    // sim unit = 1 (cos ≥ 0.55), coverage = 3/4 → 0.55 + 0.3375 = 0.8875
    expect(
      computeMatch(0.6, ["react", "go", "sql"], ["React", "Go", "SQL", "Kafka"]).score,
    ).toBe(89);
    // no skill overlap, sim unit 0.55 → 0.3025
    expect(computeMatch(0.37, [], ["React", "Go"]).score).toBe(30);
  });

  it("uses similarity alone when the job lists no skills", () => {
    expect(computeMatch(0.39, ["react"], []).score).toBe(60);
    expect(computeMatch(0.35, ["react"], []).missingSkills).toEqual([]);
  });

  it("ranks a better fit higher and stays within 0-100", () => {
    const strong = computeMatch(0.5, ["react", "typescript"], ["React", "TypeScript"]);
    const weak = computeMatch(0.2, ["react", "typescript"], ["Go", "Kafka"]);
    expect(strong.score).toBeGreaterThan(weak.score + 40);
    for (const m of [
      strong,
      weak,
      computeMatch(-1, [], ["x"]),
      computeMatch(5, ["x"], ["x"]),
    ]) {
      expect(m.score).toBeGreaterThanOrEqual(0);
      expect(m.score).toBeLessThanOrEqual(100);
    }
  });

  it("de-duplicates job skills that normalize to the same thing", () => {
    expect(computeMatch(0.4, ["js"], ["JavaScript", "js"]).matchedSkills).toEqual([
      "JavaScript",
    ]);
  });

  it("counts a skill the resume text mentions, using whole tokens only", () => {
    const m = computeMatch(
      0.4,
      [],
      ["React", "C", "C++", "Node.js"],
      "Built apps with React and Node.js. Used C++.",
    );
    expect(m.matchedSkills).toEqual(["React", "C++", "Node.js"]);
    expect(m.missingSkills).toEqual(["C"]);
  });
});
