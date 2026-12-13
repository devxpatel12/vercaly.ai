import { after, NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { resumeIdParamSchema } from "@/lib/validations/resume";
import { analysisService } from "@/server/services/analysis-service";

// The AI call runs after the response is sent; allow it time on serverless platforms.
export const maxDuration = 60;

type Ctx = RouteContext<"/api/v1/resumes/[id]/analyses">;

export const GET = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("analysis:run");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  return NextResponse.json({ data: await analysisService.listForResume(user._id, id) });
});

/** Starts an analysis and returns 202 immediately; poll GET /api/v1/analyses/:id. */
export const POST = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("analysis:run");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  const { analysis, run } = await analysisService.start(user, id);
  if (run) after(() => analysisService.run(user._id, analysis.id));
  return NextResponse.json({ data: analysis }, { status: run ? 202 : 200 });
});
