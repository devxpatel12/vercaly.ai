import { describe, expect, it } from "vitest";
import { normalizeSkill, normalizeSkills, skillKey } from "./skills";

describe("skills", () => {
  it("maps aliases to one canonical name", () => {
    expect(normalizeSkill("js")).toBe("JavaScript");
    expect(normalizeSkill(" Javascript ")).toBe("JavaScript");
    expect(normalizeSkill("nodejs")).toBe("Node.js");
    expect(normalizeSkill("K8s")).toBe("Kubernetes");
    expect(normalizeSkill("postgres")).toBe("PostgreSQL");
  });
  it("keeps unknown skills as typed (trimmed, spaces collapsed)", () => {
    expect(normalizeSkill("  Quantum   Basketry ")).toBe("Quantum Basketry");
  });
  it("de-duplicates across aliases and caps the list", () => {
    expect(normalizeSkills(["JS", "javascript", "TypeScript", "ts", ""])).toEqual([
      "JavaScript",
      "TypeScript",
    ]);
    expect(
      normalizeSkills(
        Array.from({ length: 100 }, (_, i) => `s${i}`),
        10,
      ),
    ).toHaveLength(10);
  });
  it("skillKey is case/space insensitive", () => {
    expect(skillKey("  Node   JS ")).toBe("node js");
  });
});
