import "server-only";
import { normalizeSkills, skillKey } from "@/lib/skills";

/** Bump when the formula changes. */
export const MATCHING_VERSION = "v1";

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / (Math.sqrt(na) * Math.sqrt(nb));
}

/**
 * OpenAI text-embedding-3 cosine similarities between a resume and a job posting
 * typically fall in ~0.15 (unrelated) to ~0.55 (strong fit). Stretch that band to 0..1.
 */
export const SIM_FLOOR = 0.15;
export const SIM_CEIL = 0.55;
export const similarityToUnit = (cos: number) =>
  Math.min(1, Math.max(0, (cos - SIM_FLOOR) / (SIM_CEIL - SIM_FLOOR)));

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Whole-token, case-insensitive mention ("C" must not match "React"; "C++" and "Node.js" work). */
function mentions(lowerText: string, skill: string): boolean {
  return new RegExp(`(?<![a-z0-9+#])${escapeRe(skill.toLowerCase())}(?![a-z0-9+#])`).test(
    lowerText,
  );
}

export type MatchResult = {
  /** 0–100 */
  score: number;
  /** raw cosine similarity */
  similarity: number;
  matchedSkills: string[];
  missingSkills: string[];
};

/**
 * score = 55% semantic similarity + 45% skill coverage (when the job lists skills),
 * otherwise 100% semantic similarity. Skills are compared after normalization, so
 * "JS" on a resume matches "JavaScript" on a job.
 */
export function computeMatch(
  similarity: number,
  resumeSkills: readonly string[],
  jobSkills: readonly string[],
  resumeText = "",
): MatchResult {
  const have = new Set(normalizeSkills(resumeSkills, 200).map(skillKey));
  const required = normalizeSkills(jobSkills);
  // A skill counts if it was extracted/declared, or the resume text literally mentions it.
  const text = resumeText.toLowerCase();
  const hit = (s: string) => have.has(skillKey(s)) || (text !== "" && mentions(text, s));
  const matchedSkills = required.filter(hit);
  const missingSkills = required.filter((s) => !hit(s));

  const sim = similarityToUnit(similarity);
  const blended =
    required.length > 0
      ? 0.55 * sim + 0.45 * (matchedSkills.length / required.length)
      : sim;

  return {
    score: Math.round(blended * 100),
    similarity,
    matchedSkills,
    missingSkills,
  };
}
