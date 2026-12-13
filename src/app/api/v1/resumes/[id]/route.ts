import { NextResponse } from "next/server";
import { parseBody, route } from "@/server/lib/api";
import { requirePermission } from "@/server/lib/auth";
import { resumeIdParamSchema, updateResumeSchema } from "@/lib/validations/resume";
import { resumeService } from "@/server/services/resume-service";

type Ctx = RouteContext<"/api/v1/resumes/[id]">;

export const GET = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("resumes:manage");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  return NextResponse.json({ data: await resumeService.get(user._id, id) });
});

export const PATCH = route<Ctx>(async (req, ctx) => {
  const { user } = await requirePermission("resumes:manage");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  const input = await parseBody(req, updateResumeSchema);
  if (input.title) await resumeService.rename(user._id, id, input.title);
  const data = input.isPrimary
    ? await resumeService.setPrimary(user._id, id)
    : await resumeService.get(user._id, id);
  return NextResponse.json({ data });
});

export const DELETE = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("resumes:manage");
  const { id } = resumeIdParamSchema.parse(await ctx.params);
  await resumeService.remove(user._id, id);
  return new NextResponse(null, { status: 204 });
});
