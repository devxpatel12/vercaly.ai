import { z } from "zod";
import { BILLING_PERIODS } from "@/lib/billing";

export const checkoutSchema = z.object({ period: z.enum(BILLING_PERIODS) }).strict();

/** What Razorpay Checkout hands the browser after a successful payment. */
export const verifyPaymentSchema = z
  .object({
    razorpay_order_id: z.string().min(1).max(100),
    razorpay_payment_id: z.string().min(1).max(100),
    razorpay_signature: z.string().min(1).max(200),
  })
  .strict();
