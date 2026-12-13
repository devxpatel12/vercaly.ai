import "server-only";
import { randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import {
  BILLING_CURRENCY,
  PRO_PRICING,
  effectivePlan,
  type BillingPeriod,
} from "@/lib/billing";
import type { CheckoutDto, SubscriptionDto } from "@/lib/types/billing";
import { AppError, notFound } from "@/server/lib/errors";
import { razorpay } from "@/server/payments/razorpay";
import { paymentRepository } from "@/server/repositories/payment-repository";
import { userRepository } from "@/server/repositories/user-repository";

async function subscriptionOf(userId: Types.ObjectId): Promise<SubscriptionDto> {
  const u = await userRepository.findById(userId);
  const plan = effectivePlan(u?.plan, u?.planExpiresAt);
  return { plan, planExpiresAt: u?.planExpiresAt?.toISOString() ?? null };
}

/**
 * Turn a paid order into Pro time, exactly once. Safe to call from Checkout verification and
 * from the webhook, in any order or concurrently: only the call that claims the order grants.
 */
async function fulfill(orderId: string, paymentId: string): Promise<boolean> {
  const claimed = await paymentRepository.claim(orderId, paymentId);
  if (!claimed) return false; // already fulfilled (or unknown order)
  try {
    await userRepository.grantPro(claimed.userId, PRO_PRICING[claimed.period].days);
    return true;
  } catch (err) {
    await paymentRepository.release(orderId).catch(() => {}); // let a retry/webhook finish it
    throw err;
  }
}

export const billingService = {
  subscription: subscriptionOf,

  /** Create a Razorpay order priced by the server and remember it against this user. */
  async checkout(userId: Types.ObjectId, period: BillingPeriod): Promise<CheckoutDto> {
    const { amount, label } = PRO_PRICING[period];
    const order = await razorpay.createOrder({
      amount,
      currency: BILLING_CURRENCY,
      receipt: `pro_${randomBytes(8).toString("hex")}`, // ≤ 40 chars
      notes: { userId: String(userId), period },
    });
    await paymentRepository.create({
      userId,
      orderId: order.id,
      period,
      amount,
      currency: BILLING_CURRENCY,
    });
    return {
      keyId: razorpay.keyId(),
      orderId: order.id,
      amount,
      currency: BILLING_CURRENCY,
      period,
      description: `Vercaly Pro · ${label}`,
    };
  },

  /** Browser callback after Checkout: verify the signature, then grant Pro. */
  async verify(
    userId: Types.ObjectId,
    input: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    },
  ): Promise<SubscriptionDto> {
    const payment = await paymentRepository.findByOrder(input.razorpay_order_id);
    // Someone else's order looks the same as a missing one.
    if (!payment || String(payment.userId) !== String(userId)) throw notFound("Order");
    if (
      !razorpay.verifyPayment(
        input.razorpay_order_id,
        input.razorpay_payment_id,
        input.razorpay_signature,
      )
    ) {
      throw new AppError("BAD_REQUEST", "Payment could not be verified.");
    }
    await fulfill(payment.orderId, input.razorpay_payment_id);
    return subscriptionOf(userId);
  },

  /**
   * Razorpay -> app. Backs up `verify` when the user closes the tab after paying.
   * Returns true if the event was understood (always 200 for those so Razorpay stops retrying).
   */
  async handleWebhook(rawBody: string, signature: string | null): Promise<void> {
    if (!signature || !razorpay.verifyWebhook(rawBody, signature)) {
      throw new AppError("BAD_REQUEST", "Invalid webhook signature");
    }
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number } };
      };
    };
    if (event.event !== "payment.captured" && event.event !== "order.paid") return;
    const entity = event.payload?.payment?.entity;
    if (!entity?.id || !entity.order_id) return;

    const payment = await paymentRepository.findByOrder(entity.order_id);
    // Ignore orders we never created and amounts that don't match what we charged.
    if (!payment || entity.amount !== payment.amount) return;
    await fulfill(entity.order_id, entity.id);
  },
};
