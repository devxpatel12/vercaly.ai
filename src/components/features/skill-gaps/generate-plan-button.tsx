"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function GeneratePlanButton({
  resumeId,
  label,
  variant = "default",
}: {
  resumeId: string;
  label: string;
  variant?: "default" | "outline";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    try {
      const res = await fetch("/api/v1/skill-gaps/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resumeId }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not create the plan.");
      toast.success("Learning plan ready.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create the plan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button onClick={generate} disabled={busy} variant={variant}>
      {busy ? (
        <Loader2 className="animate-spin" aria-hidden />
      ) : (
        <GraduationCap aria-hidden />
      )}
      {busy ? "Creating plan…" : label}
    </Button>
  );
}
