import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { billingService } from "@/server/services/billing-service";

/** Razorpay -> app. Authenticated by the X-Razorpay-Signature HMAC over the raw body. */
export const POST = route(async (req) => {
  const raw = await req.text(); // must be the exact bytes Razorpay signed
  await billingService.handleWebhook(raw, req.headers.get("x-razorpay-signature"));
  return NextResponse.json({ received: true });
});
