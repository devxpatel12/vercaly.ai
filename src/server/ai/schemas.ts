import "server-only";
import { z } from "zod";

/**
 * What we ask the model to return. Deliberately constraint-free (no min/max)
 * because OpenAI strict mode supports only a subset of JSON Schema; values are
 * clamped/validated afterwards in `sanitizeAnalysis`.
 */
export const aiAnalysisSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  suggestions: z.array(
    z.object({
      section: z.string(),
      issue: z.string(),
      fix: z.string(),
      priority: z.enum(["high", "medium", "low"]),
    }),
  ),
  extracted: z.object({
    skills: z.array(z.string()),
    experienceYears: z.number(),
    education: z.array(z.string()),
    titles: z.array(z.string()),
  }),
  atsIssues: z.array(z.string()),
  ratings: z.object({
    structure: z.number(),
    content: z.number(),
    impact: z.number(),
  }),
});

export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

/** JSON Schema for OpenAI structured outputs (strict). */
export function aiAnalysisJsonSchema(): Record<string, unknown> {
  const { $schema: _ignored, ...schema } = z.toJSONSchema(aiAnalysisSchema) as Record<
    string,
    unknown
  >;
  void _ignored;
  return schema;
}

const clampScore = (n: number) =>
  Math.round(Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0)));
const cleanList = (xs: string[], max: number, maxLen = 300) =>
  xs
    .map((x) => x.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, max);

/** Bound everything the model returned before it is stored or shown. */
export function sanitizeAnalysis(a: AiAnalysis) {
  const seen = new Set<string>();
  const skills = cleanList(a.extracted.skills, 60, 60).filter((s) => {
    const k = s.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return {
    result: {
      summary: a.summary.trim().slice(0, 1200),
      strengths: cleanList(a.strengths, 8),
      weaknesses: cleanList(a.weaknesses, 8),
      suggestions: a.suggestions.slice(0, 12).map((s) => ({
        section: s.section.trim().slice(0, 60) || "General",
        issue: s.issue.trim().slice(0, 400),
        fix: s.fix.trim().slice(0, 600),
        priority: s.priority,
      })),
      extracted: {
        skills,
        experienceYears: Math.min(
          60,
          Math.max(0, Math.round(a.extracted.experienceYears * 10) / 10 || 0),
        ),
        education: cleanList(a.extracted.education, 6),
        titles: cleanList(a.extracted.titles, 10, 100),
      },
      atsIssues: cleanList(a.atsIssues, 8),
    },
    ratings: {
      structure: clampScore(a.ratings.structure),
      content: clampScore(a.ratings.content),
      impact: clampScore(a.ratings.impact),
    },
  };
}
