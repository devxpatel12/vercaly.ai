"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { MatchRunResult } from "@/lib/types/match";

export function RunMatchesButton({
  resumeId,
  label = "Find matches",
  variant = "default",
}: {
  resumeId?: string;
  label?: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/matches/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(resumeId ? { resumeId } : {}),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not find matches.");
      const r = json.data as MatchRunResult;
      toast.success(`Ranked ${r.jobsReviewed} jobs against your resume.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not find matches.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={run} disabled={busy} variant={variant}>
      {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
      {busy ? "Matching…" : label}
    </Button>
  );
}
