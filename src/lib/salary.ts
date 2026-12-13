import type { CURRENCIES } from "@/lib/constants";

/**
 * Approximate USD rates, used ONLY to order jobs by salary across currencies.
 * Never shown to users. Fine to be rough; revisit if we show converted amounts.
 */
const USD_PER_UNIT: Record<(typeof CURRENCIES)[number], number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
  CAD: 0.73,
  AUD: 0.65,
};

export function approxUsd(amount: number, currency: string): number {
  const rate = (USD_PER_UNIT as Record<string, number>)[currency] ?? 1;
  return Math.round(amount * rate);
}
