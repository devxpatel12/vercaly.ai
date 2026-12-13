import { createHmac } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PRO_PRICING, effectivePlan } from "@/lib/billing";

const KEY_SECRET = "test_key_secret";
const WEBHOOK_SECRET = "test_webhook_secret";
process.env.RAZORPAY_KEY_ID = "rzp_test_abc";
process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
process.env.MONGODB_URI = "mongodb://unused";

vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

let orderSeq = 0;
const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  return new Response(
    JSON.stringify({
      id: `order_${++orderSeq}`,
      amount: body.amount,
      currency: body.currency,
    }),
  );
});
vi.stubGlobal("fetch", fetchMock);

const { billingService } = await import("./billing-service");
const { Payment } = await import("@/server/db/models/payment");
const { User } = await import("@/server/db/models/user");

const sign = (secret: string, payload: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");
const checkoutSig = (order: string, pay: string) => sign(KEY_SECRET, `${order}|${pay}`);
const DAY = 86_400_000;

let mongod: MongoMemoryServer;
let alice: Types.ObjectId;
let bob: Types.ObjectId;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Promise.all([Payment.init(), User.init()]);
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  await Promise.all([Payment.deleteMany({}), User.deleteMany({})]);
  fetchMock.mockClear();
  alice = (await User.create({ clerkId: "a", email: "a@x.test", name: "Alice" }))._id;
  bob = (await User.create({ clerkId: "b", email: "b@x.test", name: "Bob" }))._id;
});

describe("effectivePlan", () => {
  it("is pro only while unexpired", () => {
    const now = new Date("2026-06-01");
    expect(effectivePlan("pro", new Date("2026-07-01"), now)).toBe("pro");
    expect(effectivePlan("pro", new Date("2026-05-01"), now)).toBe("free");
    expect(effectivePlan("pro", undefined, now)).toBe("free");
    expect(effectivePlan("free", new Date("2030-01-01"), now)).toBe("free");
    expect(effectivePlan(undefined, null, now)).toBe("free");
  });
});

describe("billingService.checkout", () => {
  it("prices the order on the server and stores it for the user", async () => {
    const c = await billingService.checkout(alice, "yearly");
    expect(c).toMatchObject({
      keyId: "rzp_test_abc",
      amount: PRO_PRICING.yearly.amount,
      currency: "INR",
      period: "yearly",
    });
    const sent = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sent.amount).toBe(PRO_PRICING.yearly.amount);
    expect(sent.receipt.length).toBeLessThanOrEqual(40);
    const p = await Payment.findOne({ orderId: c.orderId });
    expect(p).toMatchObject({ status: "created", amount: PRO_PRICING.yearly.amount });
    expect(String(p?.userId)).toBe(String(alice));
  });

  it("surfaces a Razorpay failure without leaving a payment row", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 500 }));
    await expect(billingService.checkout(alice, "monthly")).rejects.toMatchObject({
      code: "INTERNAL",
    });
    expect(await Payment.countDocuments()).toBe(0);
  });
});

describe("billingService.verify", () => {
  async function paid(userId: Types.ObjectId, period: "monthly" | "yearly" = "monthly") {
    const c = await billingService.checkout(userId, period);
    return { c, pay: `pay_${c.orderId}` };
  }

  it("activates Pro for the period after a valid signature", async () => {
    const { c, pay } = await paid(alice);
    const before = Date.now();
    const sub = await billingService.verify(alice, {
      razorpay_order_id: c.orderId,
      razorpay_payment_id: pay,
      razorpay_signature: checkoutSig(c.orderId, pay),
    });
    expect(sub.plan).toBe("pro");
    const exp = new Date(sub.planExpiresAt!).getTime();
    expect(exp).toBeGreaterThanOrEqual(before + 30 * DAY - 5000);
    expect(exp).toBeLessThanOrEqual(Date.now() + 30 * DAY + 5000);
    expect((await Payment.findOne({ orderId: c.orderId }))?.status).toBe("paid");
  });

  it("rejects a bad signature and grants nothing", async () => {
    const { c, pay } = await paid(alice);
    await expect(
      billingService.verify(alice, {
        razorpay_order_id: c.orderId,
        razorpay_payment_id: pay,
        razorpay_signature: checkoutSig(c.orderId, "pay_other"),
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect((await billingService.subscription(alice)).plan).toBe("free");
    expect((await Payment.findOne({ orderId: c.orderId }))?.status).toBe("created");
  });

  it("will not activate someone else's order, even with a valid signature", async () => {
    const { c, pay } = await paid(alice);
    await expect(
      billingService.verify(bob, {
        razorpay_order_id: c.orderId,
        razorpay_payment_id: pay,
        razorpay_signature: checkoutSig(c.orderId, pay),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect((await billingService.subscription(bob)).plan).toBe("free");
    expect((await billingService.subscription(alice)).plan).toBe("free");
  });

  it("is idempotent: replaying the same payment doesn't add time twice", async () => {
    const { c, pay } = await paid(alice);
    const input = {
      razorpay_order_id: c.orderId,
      razorpay_payment_id: pay,
      razorpay_signature: checkoutSig(c.orderId, pay),
    };
    const first = await billingService.verify(alice, input);
    const second = await billingService.verify(alice, input);
    expect(second.planExpiresAt).toBe(first.planExpiresAt);
  });

  it("stacks a second purchase onto the remaining time", async () => {
    const one = await paid(alice);
    const a = await billingService.verify(alice, {
      razorpay_order_id: one.c.orderId,
      razorpay_payment_id: one.pay,
      razorpay_signature: checkoutSig(one.c.orderId, one.pay),
    });
    const two = await paid(alice, "yearly");
    const b = await billingService.verify(alice, {
      razorpay_order_id: two.c.orderId,
      razorpay_payment_id: two.pay,
      razorpay_signature: checkoutSig(two.c.orderId, two.pay),
    });
    const gap =
      new Date(b.planExpiresAt!).getTime() - new Date(a.planExpiresAt!).getTime();
    expect(Math.round(gap / DAY)).toBe(365);
  });

  it("an expired Pro buyer restarts from now, not from the old expiry", async () => {
    await User.updateOne(
      { _id: alice },
      { $set: { plan: "pro", planExpiresAt: new Date(Date.now() - 100 * DAY) } },
    );
    expect((await billingService.subscription(alice)).plan).toBe("free");
    const { c, pay } = await paid(alice);
    const sub = await billingService.verify(alice, {
      razorpay_order_id: c.orderId,
      razorpay_payment_id: pay,
      razorpay_signature: checkoutSig(c.orderId, pay),
    });
    const left = (new Date(sub.planExpiresAt!).getTime() - Date.now()) / DAY;
    expect(left).toBeGreaterThan(29);
    expect(left).toBeLessThanOrEqual(30);
  });
});

describe("billingService.handleWebhook", () => {
  const event = (orderId: string, amount: number, name = "payment.captured") =>
    JSON.stringify({
      event: name,
      payload: {
        payment: { entity: { id: `pay_${orderId}`, order_id: orderId, amount } },
      },
    });
  const send = (body: string, secret = WEBHOOK_SECRET) =>
    billingService.handleWebhook(body, sign(secret, body));

  it("activates Pro from a captured payment even if the browser never called verify", async () => {
    const c = await billingService.checkout(alice, "monthly");
    await send(event(c.orderId, c.amount));
    expect((await billingService.subscription(alice)).plan).toBe("pro");
  });

  it("doesn't double-grant when both Checkout and the webhook fire", async () => {
    const c = await billingService.checkout(alice, "monthly");
    const pay = `pay_${c.orderId}`;
    const a = await billingService.verify(alice, {
      razorpay_order_id: c.orderId,
      razorpay_payment_id: pay,
      razorpay_signature: checkoutSig(c.orderId, pay),
    });
    await send(event(c.orderId, c.amount));
    await send(event(c.orderId, c.amount, "order.paid"));
    expect((await billingService.subscription(alice)).planExpiresAt).toBe(
      a.planExpiresAt,
    );
  });

  it("rejects a forged or missing signature", async () => {
    const c = await billingService.checkout(alice, "monthly");
    const body = event(c.orderId, c.amount);
    await expect(send(body, "wrong_secret")).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(billingService.handleWebhook(body, null)).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    expect((await billingService.subscription(alice)).plan).toBe("free");
  });

  it("ignores amount mismatches, unknown orders and unrelated events", async () => {
    const c = await billingService.checkout(alice, "monthly");
    await send(event(c.orderId, 100)); // paid ₹1 for a ₹499 order
    await send(event("order_unknown", 49_900));
    await send(event(c.orderId, c.amount, "payment.failed"));
    await send(JSON.stringify({ event: "payment.captured", payload: {} }));
    expect((await billingService.subscription(alice)).plan).toBe("free");
  });
});
