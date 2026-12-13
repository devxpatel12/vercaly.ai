import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { AppError } from "@/server/lib/errors";
import { getEnv } from "@/server/lib/env";

/**
 * Minimal Razorpay client (Orders API + signature checks). Plain fetch: one endpoint is all we use.
 * Docs: https://razorpay.com/docs/payments/server-integration/nodejs/payment-gateway/build-integration/
 */
function credentials() {
  const { RAZORPAY_KEY_ID: keyId, RAZORPAY_KEY_SECRET: keySecret } = getEnv();
  if (!keyId || !keySecret) {
    console.error("RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set");
    throw new AppError("INTERNAL", "Payments are not configured");
  }
  return { keyId, keySecret };
}

export type RazorpayOrder = { id: string; amount: number; currency: string };

/** Constant-time hex HMAC-SHA256 comparison. */
function hmacMatches(secret: string, payload: string, signature: string): boolean {
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const razorpay = {
  /** The public key id the browser needs to open Checkout. */
  keyId: () => credentials().keyId,

  async createOrder(input: {
    amount: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrder> {
    const { keyId, keySecret } = credentials();
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error(
        "Razorpay order failed:",
        res.status,
        await res.text().catch(() => ""),
      );
      throw new AppError("INTERNAL", "Could not start the payment. Please try again.");
    }
    const order = (await res.json()) as RazorpayOrder;
    return { id: order.id, amount: order.amount, currency: order.currency };
  },

  /** Checkout success: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
  verifyPayment(orderId: string, paymentId: string, signature: string): boolean {
    return hmacMatches(credentials().keySecret, `${orderId}|${paymentId}`, signature);
  },

  /** Webhook: signature = HMAC_SHA256(raw request body, webhook secret). */
  verifyWebhook(rawBody: string, signature: string): boolean {
    const secret = getEnv().RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      console.error("RAZORPAY_WEBHOOK_SECRET is not set");
      throw new AppError("INTERNAL", "Payments are not configured");
    }
    return hmacMatches(secret, rawBody, signature);
  },
};
