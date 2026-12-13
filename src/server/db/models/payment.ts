import "server-only";
import { Schema, model, models, type Model, type Types } from "mongoose";
import { BILLING_PERIODS, type BillingPeriod } from "@/lib/billing";

export type PaymentStatus = "created" | "paid";

export interface PaymentAttrs {
  userId: Types.ObjectId;
  /** Razorpay order id (order_...). Unique: one row per order. */
  orderId: string;
  paymentId?: string;
  period: BillingPeriod;
  /** Paise. Set by the server from PRO_PRICING, never from the client. */
  amount: number;
  currency: string;
  status: PaymentStatus;
  paidAt?: Date;
}

export type PaymentDoc = PaymentAttrs & {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

const paymentSchema = new Schema<PaymentAttrs>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    orderId: { type: String, required: true, unique: true },
    paymentId: String,
    period: { type: String, enum: BILLING_PERIODS, required: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true },
    status: { type: String, enum: ["created", "paid"], default: "created" },
    paidAt: Date,
  },
  { timestamps: true },
);

export const Payment: Model<PaymentAttrs> =
  (models.Payment as Model<PaymentAttrs>) ??
  model<PaymentAttrs>("Payment", paymentSchema);
