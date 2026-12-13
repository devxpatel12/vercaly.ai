import { describe, expect, it } from "vitest";
import { aiAnalysisJsonSchema, aiAnalysisSchema, sanitizeAnalysis } from "./schemas";

type Json = Record<string, unknown>;

/** OpenAI strict structured-output rules: closed objects, every property required, limited keywords. */
function strictViolations(node: unknown, path = "$"): string[] {
  if (!node || typeof node !== "object") return [];
  const n = node as Json;
  const out: string[] = [];
  const banned = [
    "$ref",
    "oneOf",
    "allOf",
    "minLength",
    "maxLength",
    "minItems",
    "maxItems",
    "minimum",
    "maximum",
    "pattern",
    "format",
    "default",
  ];
  for (const k of banned) if (k in n) out.push(`${path}: unsupported keyword ${k}`);
  if (n.type === "object") {
    const props = Object.keys((n.properties as Json) ?? {});
    if (n.additionalProperties !== false)
      out.push(`${path}: additionalProperties must be false`);
    const required = ((n.required as string[]) ?? []).slice().sort();
    if (JSON.stringify(required) !== JSON.stringify(props.slice().sort()))
      out.push(`${path}: all properties must be required`);
    for (const [k, v] of Object.entries((n.properties as Json) ?? {}))
      out.push(...strictViolations(v, `${path}.${k}`));
  }
  if (n.type === "array") out.push(...strictViolations(n.items, `${path}[]`));
  return out;
}

describe("AI output schema", () => {
  it("is valid for OpenAI strict mode", () => {
    const schema = aiAnalysisJsonSchema();
    expect(schema).not.toHaveProperty("$schema");
    expect(strictViolations(schema)).toEqual([]);
  });

  const valid = {
    summary: "ok",
    strengths: ["a"],
    weaknesses: ["b"],
    suggestions: [{ section: "Skills", issue: "i", fix: "f", priority: "high" as const }],
    extracted: {
      skills: ["TypeScript", "typescript", " "],
      experienceYears: 2.34,
      education: [],
      titles: [],
    },
    atsIssues: [],
    ratings: { structure: 80, content: 70, impact: 60 },
  };

  it("accepts a valid payload and rejects malformed ones", () => {
    expect(aiAnalysisSchema.safeParse(valid).success).toBe(true);
    expect(aiAnalysisSchema.safeParse({ ...valid, ratings: undefined }).success).toBe(
      false,
    );
    expect(
      aiAnalysisSchema.safeParse({
        ...valid,
        suggestions: [{ ...valid.suggestions[0], priority: "urgent" }],
      }).success,
    ).toBe(false);
  });

  it("sanitizeAnalysis clamps ratings, de-duplicates skills and bounds sizes", () => {
    const s = sanitizeAnalysis({
      ...valid,
      ratings: { structure: 150, content: -20, impact: Number.NaN },
      strengths: Array.from({ length: 30 }, (_, i) => `s${i}`),
    });
    expect(s.ratings).toEqual({ structure: 100, content: 0, impact: 0 });
    expect(s.result.extracted.skills).toEqual(["TypeScript"]);
    expect(s.result.strengths).toHaveLength(8);
    expect(s.result.extracted.experienceYears).toBe(2.3);
  });
});
