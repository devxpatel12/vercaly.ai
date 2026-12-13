"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { MatchStatus } from "@/lib/types/match";

/** PATCH a match's status, then refresh server data. */
export function useMatchStatus() {
  const router = useRouter();
  return async function setStatus(id: string, status: MatchStatus, successMsg?: string) {
    try {
      const res = await fetch(`/api/v1/matches/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error?.message ?? "Could not update the match.");
      }
      if (successMsg) toast.success(successMsg);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update the match.");
    }
  };
}
