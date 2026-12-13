import { NextResponse, type NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { route } from "@/server/lib/api";
import { AppError } from "@/server/lib/errors";
import { mapClerkFields, userService } from "@/server/services/user-service";

/** Clerk -> app sync. Signature is verified with CLERK_WEBHOOK_SIGNING_SECRET. */
export const POST = route(async (req) => {
  let evt;
  try {
    evt = await verifyWebhook(req as NextRequest);
  } catch {
    throw new AppError("BAD_REQUEST", "Invalid webhook signature");
  }

  switch (evt.type) {
    case "user.created":
    case "user.updated": {
      const d = evt.data;
      const primary = d.email_addresses.find((e) => e.id === d.primary_email_address_id);
      await userService.syncFromClerk(
        d.id,
        mapClerkFields({
          primaryEmail: primary?.email_address ?? d.email_addresses[0]?.email_address,
          firstName: d.first_name,
          lastName: d.last_name,
          imageUrl: d.image_url,
        }),
      );
      break;
    }
    case "user.deleted":
      if (evt.data.id) await userService.purgeData(evt.data.id);
      break;
  }
  return NextResponse.json({ received: true });
});
