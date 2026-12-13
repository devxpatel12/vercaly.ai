import "server-only";
import type { Types } from "mongoose";
import { connectDB } from "@/server/db/connect";
import { Payment, type PaymentAttrs, type PaymentDoc } from "@/server/db/models/payment";

const asDoc = (x: unknown) => x as PaymentDoc | null;

export const paymentRepository = {
  async create(
    data: Pick<PaymentAttrs, "userId" | "orderId" | "period" | "amount" | "currency">,
  ) {
    await connectDB();
    return (
      await Payment.create({ ...data, status: "created" })
    ).toObject() as unknown as PaymentDoc;
  },

  async findByOrder(orderId: string) {
    await connectDB();
    return asDoc(await Payment.findOne({ orderId }).lean());
  },

  /**
   * Claim an order for fulfilment. Only the one caller that flips created → paid gets the
   * document back, so a payment is granted once even if Checkout and the webhook race.
   */
  async claim(orderId: string, paymentId: string) {
    await connectDB();
    return asDoc(
      await Payment.findOneAndUpdate(
        { orderId, status: "created" },
        { $set: { status: "paid", paymentId, paidAt: new Date() } },
        { returnDocument: "after", lean: true },
      ),
    );
  },

  /** Undo a claim when granting failed, so a retry (or the webhook) can fulfil it. */
  async release(orderId: string) {
    await connectDB();
    await Payment.updateOne(
      { orderId, status: "paid" },
      { $set: { status: "created" }, $unset: { paymentId: "", paidAt: "" } },
    );
  },

  async recentPaidForUser(userId: Types.ObjectId, limit: number) {
    await connectDB();
    return (await Payment.find({ userId, status: "paid" })
      .sort({ paidAt: -1 })
      .limit(limit)
      .lean()) as unknown as PaymentDoc[];
  },
};
