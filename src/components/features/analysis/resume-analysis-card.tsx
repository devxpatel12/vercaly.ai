"use client";

import Link from "next/link";
import { FileText, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AnalysisDto } from "@/lib/types/analysis";
import type { ResumeSummaryDto } from "@/lib/types/resume";
import { formatDate } from "@/lib/format";
import { ScoreRing, scoreLabel, scoreTone } from "./score-ring";
import { useAnalysis } from "./use-analysis";
import { cn } from "@/lib/utils";

/** One resume on the AI Analysis overview: its latest result, or a way to run one. */
export function ResumeAnalysisCard({
  resume,
  initial,
}: {
  resume: ResumeSummaryDto;
  initial: AnalysisDto | null;
}) {
  const { analysis, starting, processing, start } = useAnalysis(resume.id, initial);
  const done = analysis?.status === "completed" && analysis.score && analysis.result;
  const report = `/analysis/${resume.id}`;

  return (
    <li className="rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-primary">
          <FileText className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{resume.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {resume.originalName} · {resume.wordCount} words
          </p>
        </div>
        {resume.isPrimary && (
          <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
            Primary
          </span>
        )}
      </div>

      <div className="mt-4">
        {done ? (
          <div className="flex items-center gap-4">
            <ScoreRing score={analysis.score!.overall} size={84} />
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-xs font-semibold uppercase tracking-wide",
                  scoreTone(analysis.score!.overall),
                )}
              >
                {scoreLabel(analysis.score!.overall)} · analyzed{" "}
                {formatDate(analysis.createdAt)}
              </p>
              <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                {analysis.result!.summary}
              </p>
            </div>
          </div>
        ) : processing ? (
          <div
            className="flex items-center gap-3 text-sm"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
            <span>Analyzing your resume… this takes about 15 seconds.</span>
          </div>
        ) : analysis?.status === "failed" ? (
          <p className="text-sm text-destructive" role="alert">
            {analysis.error ?? "The analysis failed."}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">Not analyzed yet.</p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {done || processing ? (
          <Link
            href={report}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            View full report
          </Link>
        ) : (
          <Button onClick={start} disabled={starting}>
            <Sparkles aria-hidden />
            {starting
              ? "Starting…"
              : analysis?.status === "failed"
                ? "Try again"
                : "Analyze"}
          </Button>
        )}
      </div>
    </li>
  );
}
