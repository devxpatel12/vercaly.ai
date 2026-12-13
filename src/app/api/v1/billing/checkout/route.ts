import { NextResponse } from "next/server";
import { parseBody, route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { checkoutSchema } from "@/lib/validations/billing";
import { billingService } from "@/server/services/billing-service";

/** Start a Pro purchase: returns what Razorpay Checkout needs to open. */
export const POST = route(async (req) => {
  const { user } = await requirePermission("resumes:manage");
  const { period } = await parseBody(req, checkoutSchema);
  return NextResponse.json({ data: await billingService.checkout(user._id, period) });
});
