import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { objectIdSchema } from "@/lib/validations/resume";
import { analysisService } from "@/server/services/analysis-service";

type Ctx = RouteContext<"/api/v1/analyses/[id]">;

export const GET = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("analysis:run");
  const id = objectIdSchema.parse((await ctx.params).id);
  return NextResponse.json({ data: await analysisService.get(user._id, id) });
});
