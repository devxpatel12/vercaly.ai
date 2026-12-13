import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { runMatchesSchema } from "@/lib/validations/match";
import { matchService } from "@/server/services/match-service";

// Embedding new jobs + one explanation call; typically a few seconds.
export const maxDuration = 60;

/** Body (optional): { resumeId }. Defaults to the primary resume. */
export const POST = route(async (req) => {
  const { user } = await requirePermission("matches:view");
  const text = await req.text();
  const input = runMatchesSchema.parse(text ? JSON.parse(text) : {});
  return NextResponse.json({ data: await matchService.run(user, input.resumeId) });
});
