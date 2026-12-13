import { AlertTriangle, CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import type { AnalysisResult, ScoreBreakdown, Suggestion } from "@/lib/types/analysis";
import { cn } from "@/lib/utils";
import { ScoreRing, scoreLabel, scoreTone } from "./score-ring";

const BREAKDOWN_LABELS: Record<keyof ScoreBreakdown, { label: string; hint: string }> = {
  structure: { label: "Structure", hint: "Sections & contact details" },
  content: { label: "Content", hint: "Clarity, length & relevance" },
  impact: { label: "Impact", hint: "Quantified achievements" },
  keywords: { label: "Keywords", hint: "Breadth of explicit skills" },
  ats: { label: "ATS-readiness", hint: "Parseable by screening software" },
  formatting: { label: "Formatting", hint: "Bullets & readability" },
};

const PRIORITY_STYLE: Record<Suggestion["priority"], string> = {
  high: "bg-destructive/10 text-destructive",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-secondary text-muted-foreground",
};

type Props = {
  score: { overall: number; breakdown: ScoreBreakdown };
  result: AnalysisResult;
};

export function AnalysisResults({ score, result }: Props) {
  const order = { high: 0, medium: 1, low: 2 } as const;
  const suggestions = [...result.suggestions].sort(
    (a, b) => order[a.priority] - order[b.priority],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border bg-card p-5">
        <ScoreRing score={score.overall} />
        <div className="min-w-[240px] flex-1 space-y-2">
          <p
            className={cn(
              "text-sm font-semibold uppercase tracking-wide",
              scoreTone(score.overall),
            )}
          >
            {scoreLabel(score.overall)}
          </p>
          <p className="text-[15px] leading-relaxed">{result.summary}</p>
          <p className="text-sm text-muted-foreground">
            {result.extracted.experienceYears > 0
              ? `${result.extracted.experienceYears} yrs experience`
              : "Early career"}
            {result.extracted.titles[0] ? ` · ${result.extracted.titles[0]}` : ""}
          </p>
        </div>
      </div>

      <section aria-labelledby="breakdown-h" className="space-y-3">
        <h3 id="breakdown-h" className="text-base font-semibold">
          Score breakdown
        </h3>
        <ul className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(BREAKDOWN_LABELS) as Array<keyof ScoreBreakdown>).map((k) => {
            const v = score.breakdown[k];
            return (
              <li key={k} className="rounded-xl border bg-card p-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium">{BREAKDOWN_LABELS[k].label}</span>
                  <span className={cn("font-semibold tabular-nums", scoreTone(v))}>
                    {v}
                  </span>
                </div>
                <div
                  className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-valuenow={v}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={BREAKDOWN_LABELS[k].label}
                >
                  <div
                    className={cn("h-full rounded-full bg-current", scoreTone(v))}
                    style={{ width: `${v}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {BREAKDOWN_LABELS[k].hint}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <Bullets
          title="Strengths"
          icon={<CheckCircle2 className="size-4 text-success" aria-hidden />}
          items={result.strengths}
        />
        <Bullets
          title="Weaknesses"
          icon={<XCircle className="size-4 text-destructive" aria-hidden />}
          items={result.weaknesses}
        />
      </div>

      {suggestions.length > 0 && (
        <section aria-labelledby="sugg-h" className="space-y-3">
          <h3 id="sugg-h" className="text-base font-semibold">
            How to improve
          </h3>
          <ol className="space-y-3">
            {suggestions.map((s, i) => (
              <li key={i} className="rounded-xl border bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-xs font-semibold capitalize",
                      PRIORITY_STYLE[s.priority],
                    )}
                  >
                    {s.priority}
                  </span>
                  <span className="text-sm font-medium">{s.section}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{s.issue}</p>
                <p className="mt-2 rounded-lg bg-accent/60 p-3 text-sm leading-relaxed">
                  {s.fix}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {result.extracted.skills.length > 0 && (
        <section aria-labelledby="skills-h" className="space-y-3">
          <h3 id="skills-h" className="text-base font-semibold">
            Skills we detected
          </h3>
          <ul className="flex flex-wrap gap-2">
            {result.extracted.skills.map((s) => (
              <li
                key={s}
                className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium text-primary"
              >
                {s}
              </li>
            ))}
          </ul>
        </section>
      )}

      {result.atsIssues.length > 0 && (
        <section aria-labelledby="ats-h" className="space-y-3">
          <h3 id="ats-h" className="flex items-center gap-2 text-base font-semibold">
            <ShieldAlert className="size-4 text-amber-600" aria-hidden /> ATS issues
          </h3>
          <ul className="space-y-2">
            {result.atsIssues.map((t, i) => (
              <li key={i} className="flex gap-2 text-sm">
                <AlertTriangle
                  className="mt-0.5 size-4 shrink-0 text-amber-600"
                  aria-hidden
                />
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Bullets({
  title,
  icon,
  items,
}: {
  title: string;
  icon: React.ReactNode;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-xl border bg-card p-4">
      <h3 className="mb-3 text-base font-semibold">{title}</h3>
      <ul className="space-y-2">
        {items.map((t, i) => (
          <li key={i} className="flex gap-2 text-sm leading-relaxed">
            <span className="mt-0.5 shrink-0">{icon}</span>
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
