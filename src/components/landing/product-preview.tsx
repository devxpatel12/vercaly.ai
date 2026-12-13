import { BadgeCheck, Sparkles } from "lucide-react";
import { MatchBadge } from "@/components/features/dashboard/match-badge";
import { ScoreRing } from "@/components/features/analysis/score-ring";
import { cn } from "@/lib/utils";

const BARS: Array<[string, number]> = [
  ["Structure", 86],
  ["Impact", 71],
  ["Keywords", 64],
  ["ATS-readiness", 90],
];
const tone = (n: number) =>
  n >= 80 ? "bg-success" : n >= 60 ? "bg-primary" : "bg-amber-500";

const MATCHES = [
  { title: "Frontend Developer", meta: "Remote · Full-time", score: 96 },
  { title: "Full-Stack Engineer", meta: "Hybrid · Full-time", score: 91 },
  { title: "Software Engineering Intern", meta: "Remote · Internship", score: 84 },
];

/** Illustrative product shot built from the real UI components. The data is sample data. */
export function ProductPreview({ className }: { className?: string }) {
  return (
    <div
      className={cn("relative", className)}
      aria-label="Illustration of the Vercaly.ai dashboard (sample data)"
      role="img"
    >
      <div className="overflow-hidden rounded-2xl border bg-card shadow-2xl shadow-primary/10">
        <div className="flex items-center gap-1.5 border-b bg-accent/60 px-4 py-3">
          <span className="size-2.5 rounded-full bg-destructive/60" />
          <span className="size-2.5 rounded-full bg-amber-400" />
          <span className="size-2.5 rounded-full bg-success/70" />
          <span className="ml-3 rounded-md bg-card px-3 py-0.5 text-xs text-muted-foreground">
            app.vercaly.ai/resumes
          </span>
        </div>

        <div className="grid gap-5 p-5 sm:pb-32 md:grid-cols-[auto_1fr] md:p-6 md:pb-32">
          <div className="flex items-center gap-5 md:flex-col md:items-start">
            <ScoreRing score={82} size={120} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-success">
                Excellent
              </p>
              <p className="mt-1 text-sm font-medium">Resume score</p>
              <p className="text-xs text-muted-foreground">Sample analysis</p>
            </div>
          </div>

          <div className="space-y-3.5">
            {BARS.map(([label, v]) => (
              <div key={label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-medium">{label}</span>
                  <span className="tabular-nums text-muted-foreground">{v}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", tone(v))}
                    style={{ width: `${v}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="rounded-xl bg-accent/60 p-3 text-sm leading-relaxed">
              <span className="mr-1.5 rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-semibold text-destructive">
                High
              </span>
              Add outcomes to your project bullets, e.g. “…supporting 1,200 students”.
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -bottom-16 -left-4 hidden w-[300px] rounded-2xl border bg-card p-4 shadow-xl shadow-primary/10 sm:block lg:-left-10">
        <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="size-4 text-primary" aria-hidden /> Top matches
        </p>
        <ul className="space-y-3">
          {MATCHES.map((m) => (
            <li key={m.title} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{m.title}</p>
                <p className="text-xs text-muted-foreground">{m.meta}</p>
              </div>
              <MatchBadge score={m.score} />
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute -right-3 -top-4 hidden items-center gap-2 rounded-xl border bg-card px-3.5 py-2 text-sm font-medium shadow-lg sm:flex lg:-right-6">
        <BadgeCheck className="size-4 fill-success text-white" aria-hidden /> ATS-friendly
      </div>
    </div>
  );
}
