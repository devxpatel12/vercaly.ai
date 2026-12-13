import { describe, expect, it } from "vitest";
import { WEIGHTS, computeHeuristics, computeScore } from "./index";

const GOOD = `Jane Doe
jane.doe@example.com | +1 555 123 4567 | linkedin.com/in/janedoe | github.com/janedoe

Summary
Full-stack engineer with 4 years of experience shipping TypeScript products.

Experience
Software Engineer, Acme Corp
- Built a React dashboard used by 12,000 customers, cutting support tickets by 35%
- Designed REST APIs in Node.js handling 2M requests per day
- Reduced CI time from 20 to 8 minutes by parallelising tests
- Led a team of 4 engineers to deliver the billing migration 3 weeks early
- Optimized PostgreSQL queries, improving p95 latency by 40%
- Mentored 3 junior developers through code review and pairing

Education
B.Sc. Computer Science, State University

Skills
TypeScript, React, Node.js, PostgreSQL, Docker, AWS, GraphQL, Jest

Projects
Open-source CLI with 1,500 GitHub stars
- Implemented plugin system adopted by 20 contributors
- Wrote documentation site visited by 5,000 users monthly`;

const BAD = `john
i worked at a shop and did many things like helping customers and other stuff that was needed
i am hard working and a team player and i like to learn new things every day`;

describe("computeHeuristics", () => {
  it("scores a strong resume well above a weak one on every axis that matters", () => {
    const good = computeHeuristics(GOOD, 8);
    const bad = computeHeuristics(BAD, 0);
    expect(good.structure).toBeGreaterThan(bad.structure + 30);
    expect(good.impact).toBeGreaterThan(bad.impact + 30);
    expect(good.ats).toBeGreaterThan(bad.ats + 30);
    expect(good.keywords).toBeGreaterThan(bad.keywords);
  });

  it("keeps every score within 0-100 and is deterministic", () => {
    for (const t of [GOOD, BAD, "", "x ".repeat(5000)]) {
      const h = computeHeuristics(t, 3);
      Object.values(h).forEach((v) => {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      });
      expect(computeHeuristics(t, 3)).toEqual(h);
    }
  });

  it("penalizes resumes that are far too long", () => {
    expect(computeHeuristics("word ".repeat(2500), 0).content).toBeLessThan(
      computeHeuristics(GOOD, 0).content,
    );
  });
});

describe("computeScore", () => {
  it("weights sum to 1", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  });

  it("blends model ratings 50/50 into structure/content/impact only", () => {
    const h = {
      structure: 60,
      content: 60,
      impact: 60,
      keywords: 70,
      ats: 80,
      formatting: 90,
    };
    const { breakdown } = computeScore(h, { structure: 100, content: 20, impact: 60 });
    expect(breakdown).toEqual({
      structure: 80,
      content: 40,
      impact: 60,
      keywords: 70,
      ats: 80,
      formatting: 90,
    });
  });

  it("a model rating cannot push the score out of range", () => {
    const h = computeHeuristics(GOOD, 8);
    const { overall } = computeScore(h, { structure: 100, content: 100, impact: 100 });
    expect(overall).toBeLessThanOrEqual(100);
    expect(
      computeScore(h, { structure: 0, content: 0, impact: 0 }).overall,
    ).toBeGreaterThanOrEqual(0);
  });
});
