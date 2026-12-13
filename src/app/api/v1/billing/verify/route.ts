import { NextResponse } from "next/server";
import { parseBody, route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { verifyPaymentSchema } from "@/lib/validations/billing";
import { billingService } from "@/server/services/billing-service";

/** After Checkout succeeds in the browser: verify the signature and activate Pro. */
export const POST = route(async (req) => {
  const { user } = await requirePermission("resumes:manage");
  const input = await parseBody(req, verifyPaymentSchema);
  return NextResponse.json({ data: await billingService.verify(user._id, input) });
});
