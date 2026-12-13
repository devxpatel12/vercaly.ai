"use client";

import { Loader2, Sparkles } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import type { AnalysisDto } from "@/lib/types/analysis";
import { AnalysisResults } from "./analysis-results";
import { useAnalysis } from "./use-analysis";

export function AnalysisPanel({
  resumeId,
  initial,
}: {
  resumeId: string;
  initial: AnalysisDto | null;
}) {
  const { analysis, starting, processing, start } = useAnalysis(resumeId, initial);

  return (
    <section aria-labelledby="analysis-h" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="analysis-h" className="text-xl font-semibold tracking-tight">
          AI analysis
        </h2>
        {analysis?.status === "completed" && (
          <span className="text-sm text-muted-foreground">Analyzed by Vercaly AI</span>
        )}
      </div>

      {!analysis && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-accent/40 px-6 py-10 text-center">
          <Sparkles className="size-8 text-primary" aria-hidden />
          <div>
            <p className="font-medium">Get your resume score and improvement plan</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Takes about 15 seconds. Uses 1 of your monthly analyses.
            </p>
          </div>
          <Button onClick={start} disabled={starting}>
            {starting ? "Starting…" : "Analyze resume"}
          </Button>
        </div>
      )}

      {processing && (
        <div
          className="flex items-center gap-4 rounded-2xl border bg-card p-6"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="size-6 shrink-0 animate-spin text-primary" aria-hidden />
          <div>
            <p className="font-medium">Analyzing your resume…</p>
            <p className="text-sm text-muted-foreground">
              Reviewing structure, impact and skills. You can leave this page; the result
              will be here when you return.
            </p>
          </div>
        </div>
      )}

      {analysis?.status === "failed" && (
        <div className="space-y-3">
          <ErrorState
            title="Analysis failed"
            message={analysis.error ?? "Something went wrong. Please try again."}
          />
          <Button variant="outline" onClick={start} disabled={starting}>
            {starting ? "Starting…" : "Try again"}
          </Button>
        </div>
      )}

      {analysis?.status === "completed" && analysis.score && analysis.result && (
        <AnalysisResults score={analysis.score} result={analysis.result} />
      )}
    </section>
  );
}
