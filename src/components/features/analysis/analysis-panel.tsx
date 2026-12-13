"use client";

import { useEffect, useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import type { AnalysisDto } from "@/lib/types/analysis";
import { AnalysisResults } from "./analysis-results";

const POLL_MS = 2000;
const POLL_TIMEOUT_MS = 3 * 60 * 1000;

export function AnalysisPanel({
  resumeId,
  initial,
}: {
  resumeId: string;
  initial: AnalysisDto | null;
}) {
  const [analysis, setAnalysis] = useState<AnalysisDto | null>(initial);
  const [starting, setStarting] = useState(false);
  const analysisId = analysis?.id;
  const processing = analysis?.status === "processing";

  // Poll while an analysis is running; the server reaps stuck jobs, so this always converges.
  useEffect(() => {
    if (!analysisId || !processing) return;
    const startedAt = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - startedAt > POLL_TIMEOUT_MS) return clearInterval(timer);
      try {
        const res = await fetch(`/api/v1/analyses/${analysisId}`, { cache: "no-store" });
        if (!res.ok) return;
        const { data } = (await res.json()) as { data: AnalysisDto };
        setAnalysis(data);
      } catch {
        /* transient network error: keep polling */
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [analysisId, processing]);

  async function start() {
    setStarting(true);
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/analyses`, { method: "POST" });
      const json = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error(json?.error?.message ?? "Could not start the analysis.");
      setAnalysis(json.data as AnalysisDto);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start the analysis.");
    } finally {
      setStarting(false);
    }
  }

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
