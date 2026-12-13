import { NextResponse } from "next/server";
import { parseBody, route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { objectIdSchema } from "@/lib/validations/resume";
import { updateMatchSchema } from "@/lib/validations/match";
import { matchService } from "@/server/services/match-service";

type Ctx = RouteContext<"/api/v1/matches/[id]">;

export const PATCH = route<Ctx>(async (req, ctx) => {
  const { user } = await requirePermission("matches:view");
  const id = objectIdSchema.parse((await ctx.params).id);
  const { status } = await parseBody(req, updateMatchSchema);
  await matchService.setStatus(user._id, id, status);
  return NextResponse.json({ data: { id, status } });
});
