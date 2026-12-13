import "server-only";
import type { ScoreBreakdown } from "@/lib/types/analysis";

/** Bump when weights/heuristics change. */
export const SCORING_VERSION = "v1";

/** Overall = weighted average of the six sub-scores. Weights sum to 1. */
export const WEIGHTS: Record<keyof ScoreBreakdown, number> = {
  structure: 0.2,
  content: 0.2,
  impact: 0.25,
  keywords: 0.15,
  ats: 0.1,
  formatting: 0.1,
};

const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));

const SECTION_PATTERNS = {
  experience: /^(work |professional |relevant )?(experience|employment|work history)\b/im,
  education: /^(education|academic|qualifications)\b/im,
  skills: /^(technical |key |core )?(skills|technologies|competencies)\b/im,
  projects: /^(projects|personal projects|selected projects)\b/im,
  summary: /^(summary|profile|objective|about)\b/im,
};
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const LINK = /(linkedin\.com|github\.com|https?:\/\/)/i;
const NUMBER_IN_BULLET = /(\d+\s?%|\$\s?\d|\b\d{2,}\b|\b\d+[kKmMxX]\b|\b\d+\+)/;
const ACTION_VERBS = new Set(
  `built developed designed led managed created implemented improved increased reduced launched delivered
  optimized automated analyzed collaborated engineered architected migrated deployed integrated mentored
  owned drove streamlined established shipped resolved coordinated organized presented researched tested
  maintained refactored scaled secured wrote produced achieved generated negotiated trained supported`.split(
    /\s+/,
  ),
);

const lines = (text: string) => text.split("\n").map((l) => l.trim());
const isBullet = (l: string) => /^[-•*▪◦‣–·]\s*\S/.test(l);

export type Heuristics = ScoreBreakdown;

export function computeHeuristics(text: string, skillCount: number): Heuristics {
  const all = lines(text);
  const nonEmpty = all.filter(Boolean);
  const words = (text.match(/\S+/g) ?? []).length;
  const hasEmail = EMAIL.test(text);
  const hasPhone = PHONE.test(text);
  const present = Object.fromEntries(
    Object.entries(SECTION_PATTERNS).map(([k, re]) => [k, re.test(text)]),
  ) as Record<keyof typeof SECTION_PATTERNS, boolean>;

  // structure: standard sections + contact details
  const structure =
    (present.experience || present.projects ? 30 : 0) +
    (present.education ? 20 : 0) +
    (present.skills ? 20 : 0) +
    (hasEmail ? 10 : 0) +
    (hasPhone ? 10 : 0) +
    (present.summary || present.projects ? 10 : 0);

  // content: right length + enough substance
  const bullets = nonEmpty.filter(isBullet);
  let content: number;
  if (words < 150) content = 20 + (words / 150) * 30;
  else if (words < 300) content = 50 + ((words - 150) / 150) * 40;
  else if (words <= 900) content = 90 + Math.min(10, bullets.length / 2);
  else if (words <= 1400) content = 90 - ((words - 900) / 500) * 30;
  else content = 50 - Math.min(30, (words - 1400) / 50);

  // impact: quantified achievements + strong action verbs at the start of bullets
  const candidateLines = bullets.length
    ? bullets
    : nonEmpty.filter((l) => l.split(" ").length >= 6);
  const n = Math.max(1, candidateLines.length);
  const quantified = candidateLines.filter((l) => NUMBER_IN_BULLET.test(l)).length / n;
  const verbStart =
    candidateLines.filter((l) =>
      ACTION_VERBS.has(
        l
          .replace(/^[^A-Za-z]+/, "")
          .split(/\s+/)[0]
          ?.toLowerCase() ?? "",
      ),
    ).length / n;
  const impact = candidateLines.length === 0 ? 20 : 15 + quantified * 45 + verbStart * 40;

  // keywords: breadth of explicit skills
  const keywords = Math.min(100, skillCount * 7) * (present.skills ? 1 : 0.85);

  // ats: parseable contact info, standard headings, plain characters, no giant lines (tables)
  const nonAscii = (text.match(/[^\x00-\x7F]/g) ?? []).length / Math.max(1, text.length);
  const longLines = nonEmpty.filter((l) => l.length > 220).length;
  const ats =
    (hasEmail ? 25 : 0) +
    (hasPhone ? 15 : 0) +
    (LINK.test(text) ? 10 : 0) +
    [present.experience, present.education, present.skills].filter(Boolean).length * 10 +
    (nonAscii < 0.02 ? 20 : nonAscii < 0.06 ? 10 : 0) -
    Math.min(20, longLines * 5);

  // formatting: bullets used, readable line lengths, sane blank-line usage
  const avgLen =
    nonEmpty.reduce((s, l) => s + l.length, 0) / Math.max(1, nonEmpty.length);
  const blankRatio = all.length ? (all.length - nonEmpty.length) / all.length : 0;
  const formatting =
    (bullets.length >= 5 ? 40 : bullets.length * 8) +
    (avgLen >= 25 && avgLen <= 110 ? 35 : avgLen < 25 ? 15 : 20) +
    (blankRatio > 0.05 && blankRatio < 0.35 ? 25 : 10);

  return {
    structure: clamp(structure),
    content: clamp(content),
    impact: clamp(impact),
    keywords: clamp(keywords),
    ats: clamp(ats),
    formatting: clamp(formatting),
  };
}

/**
 * Final score. structure/content/impact blend heuristics with the model's rating
 * 50/50 (the model judges quality, heuristics anchor it to measurable facts);
 * keywords/ats/formatting are heuristic-only so they stay reproducible.
 */
export function computeScore(
  heuristics: Heuristics,
  ratings: { structure: number; content: number; impact: number },
): { overall: number; breakdown: ScoreBreakdown } {
  const blend = (h: number, r: number) => clamp(h * 0.5 + r * 0.5);
  const breakdown: ScoreBreakdown = {
    structure: blend(heuristics.structure, ratings.structure),
    content: blend(heuristics.content, ratings.content),
    impact: blend(heuristics.impact, ratings.impact),
    keywords: heuristics.keywords,
    ats: heuristics.ats,
    formatting: heuristics.formatting,
  };
  const overall = clamp(
    (Object.keys(WEIGHTS) as Array<keyof ScoreBreakdown>).reduce(
      (sum, k) => sum + breakdown[k] * WEIGHTS[k],
      0,
    ),
  );
  return { overall, breakdown };
}
