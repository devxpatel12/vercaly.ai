import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { requireUser } from "@/server/lib/auth";
import { generatePlanSchema } from "@/lib/validations/skill-gap";
import { skillGapService } from "@/server/services/skill-gap-service";

export const maxDuration = 60;

/** Body (optional): { resumeId }. Defaults to the primary resume. */
export const POST = route(async (req) => {
  const { user } = await requireUser();
  const text = await req.text();
  const input = generatePlanSchema.parse(text ? JSON.parse(text) : {});
  return NextResponse.json({
    data: await skillGapService.generatePlan(user, input.resumeId),
  });
});
