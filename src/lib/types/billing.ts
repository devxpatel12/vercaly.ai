import type { BillingPeriod } from "@/lib/billing";

/** What the browser needs to open Razorpay Checkout for a server-created order. */
export type CheckoutDto = {
  keyId: string;
  orderId: string;
  /** Paise */
  amount: number;
  currency: string;
  period: BillingPeriod;
  description: string;
};

export type SubscriptionDto = { plan: "free" | "pro"; planExpiresAt: string | null };
