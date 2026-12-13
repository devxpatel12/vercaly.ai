import type { Plan } from "./constants";

export const BILLING_PERIODS = ["monthly", "yearly"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];

export const BILLING_CURRENCY = "INR";

/**
 * Pro pricing, in paise (₹1 = 100 paise). The server always prices an order from this table;
 * the client only picks a period. Each purchase adds `days` of Pro (one-time payment, no auto-renewal).
 */
export const PRO_PRICING: Record<
  BillingPeriod,
  { amount: number; days: number; label: string }
> = {
  monthly: { amount: 49_900, days: 30, label: "1 month" },
  yearly: { amount: 399_900, days: 365, label: "1 year" },
};

export const formatInr = (paise: number): string =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: BILLING_CURRENCY,
    maximumFractionDigits: 0,
  }).format(paise / 100);

/** Pro only counts while it hasn't expired; everything else is Free. */
export function effectivePlan(
  plan: string | null | undefined,
  planExpiresAt: Date | null | undefined,
  now: Date = new Date(),
): Plan {
  return plan === "pro" && planExpiresAt && planExpiresAt.getTime() > now.getTime()
    ? "pro"
    : "free";
}
