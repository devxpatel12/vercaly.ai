import { NextResponse } from "next/server";
import { parseBody, route } from "@/server/lib/api";
import { requirePermission, requireUser } from "@/server/lib/auth";
import { jobIdParamSchema, updateJobSchema } from "@/lib/validations/job";
import { jobService } from "@/server/services/job-service";

type Ctx = RouteContext<"/api/v1/jobs/[id]">;

export const GET = route<Ctx>(async (_req, ctx) => {
  const { user } = await requireUser();
  const { id } = jobIdParamSchema.parse(await ctx.params);
  return NextResponse.json({ data: await jobService.get(user._id, id) });
});

export const PATCH = route<Ctx>(async (req, ctx) => {
  const { user } = await requirePermission("jobs:post");
  const { id } = jobIdParamSchema.parse(await ctx.params);
  const input = await parseBody(req, updateJobSchema);
  return NextResponse.json({ data: await jobService.update(user._id, id, input) });
});

export const DELETE = route<Ctx>(async (_req, ctx) => {
  const { user } = await requirePermission("jobs:post");
  const { id } = jobIdParamSchema.parse(await ctx.params);
  await jobService.remove(user._id, id);
  return new NextResponse(null, { status: 204 });
});
