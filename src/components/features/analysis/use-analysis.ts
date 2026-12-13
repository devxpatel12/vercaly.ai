"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { AnalysisDto } from "@/lib/types/analysis";

const POLL_MS = 2000;
const POLL_TIMEOUT_MS = 3 * 60 * 1000;

/**
 * Start an analysis for a resume and follow it until it finishes. The server reaps stuck jobs,
 * so polling always converges; leaving the page is safe because the result is stored.
 */
export function useAnalysis(resumeId: string, initial: AnalysisDto | null) {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<AnalysisDto | null>(initial);
  const [starting, setStarting] = useState(false);
  const analysisId = analysis?.id;
  const processing = analysis?.status === "processing";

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
        if (data.status !== "processing") {
          clearInterval(timer);
          router.refresh(); // update quota / history shown by the server-rendered parts
        }
      } catch {
        /* transient network error: keep polling */
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [analysisId, processing, router]);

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

  return { analysis, starting, processing, start };
}
