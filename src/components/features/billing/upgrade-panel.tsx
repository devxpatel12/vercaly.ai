"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  BILLING_PERIODS,
  PRO_PRICING,
  formatInr,
  type BillingPeriod,
} from "@/lib/billing";
import { cn } from "@/lib/utils";
import type { CheckoutDto } from "@/lib/types/billing";
import { openCheckout } from "./razorpay-checkout";

type Props = {
  features: string[];
  isPro: boolean;
  /** ISO timestamp of when Pro ends (also set after it has lapsed). */
  expiresAt: string | null;
  prefill: { name?: string; email?: string };
};

const PERIOD_LABEL: Record<BillingPeriod, string> = {
  monthly: "Monthly",
  yearly: "Yearly",
};

/** Pro plan card: pick a period, pay with Razorpay, then confirm with the server. */
export function UpgradePanel({ features, isPro, expiresAt, prefill }: Props) {
  const router = useRouter();
  const [period, setPeriod] = useState<BillingPeriod>("yearly");
  const [busy, setBusy] = useState(false);
  const price = PRO_PRICING[period];
  const monthlyEquivalent = Math.round(price.amount / (price.days / 30) / 100); // ₹ per 30 days

  async function post<T>(url: string, body: unknown): Promise<T> {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message ?? "Something went wrong.");
    return json.data as T;
  }

  async function pay() {
    setBusy(true);
    try {
      const checkout = await post<CheckoutDto>("/api/v1/billing/checkout", { period });
      const result = await openCheckout(checkout, prefill);
      if (result.status === "dismissed") return;
      if (result.status === "failed") throw new Error(result.message);
      await post("/api/v1/billing/verify", result.response);
      toast.success("You're on Pro. Thank you!");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Payment failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col rounded-2xl border border-primary bg-card p-7 shadow-xl shadow-primary/10 ring-1 ring-primary">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Pro</h2>
        {isPro && (
          <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
            Active
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="Billing period"
        className="mt-4 inline-flex w-fit rounded-lg bg-muted p-1"
      >
        {BILLING_PERIODS.map((p) => (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={period === p}
            onClick={() => setPeriod(p)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              period === p
                ? "bg-card shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {PERIOD_LABEL[p]}
          </button>
        ))}
      </div>

      <p className="mt-4 text-4xl font-bold tracking-tight">
        {formatInr(price.amount)}
        <span className="text-base font-medium text-muted-foreground">
          {" "}
          / {price.label}
        </span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {period === "yearly"
          ? `About ₹${monthlyEquivalent.toLocaleString("en-IN")} a month`
          : "Add more time any time"}
        {" · "}One-time payment, no auto-renewal.
      </p>

      <ul className="mt-6 flex-1 space-y-3">
        {features.map((f) => (
          <li key={f} className="flex gap-2.5 text-[15px]">
            <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {f}
          </li>
        ))}
      </ul>

      <Button size="lg" className="mt-8" onClick={pay} disabled={busy}>
        {busy ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <Sparkles aria-hidden />
        )}
        {busy ? "Processing…" : isPro ? `Add ${price.label} of Pro` : `Upgrade to Pro`}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Secure payment by Razorpay (UPI, cards, netbanking, wallets).
        {isPro && expiresAt ? " New time is added after your current plan ends." : ""}
      </p>
    </div>
  );
}
