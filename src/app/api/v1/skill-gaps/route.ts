import { NextResponse } from "next/server";
import { parseQuery, route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { skillGapQuerySchema } from "@/lib/validations/skill-gap";
import { skillGapService } from "@/server/services/skill-gap-service";

export const GET = route(async (req) => {
  const { user } = await requirePermission("skill-gaps:view");
  const { resumeId } = parseQuery(req, skillGapQuerySchema);
  return NextResponse.json({ data: await skillGapService.get(user._id, resumeId) });
});
