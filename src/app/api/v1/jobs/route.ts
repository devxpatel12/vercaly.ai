import { NextResponse } from "next/server";
import { parseBody, parseQuery, route } from "@/server/lib/api";
import { requirePermission, requireUser } from "@/server/lib/auth";
import { createJobSchema, listJobsQuerySchema } from "@/lib/validations/job";
import { jobService } from "@/server/services/job-service";

export const GET = route(async (req) => {
  const { user } = await requireUser();
  const query = parseQuery(req, listJobsQuerySchema);
  return NextResponse.json({ data: await jobService.list(user._id, query) });
});

export const POST = route(async (req) => {
  const { user } = await requirePermission("jobs:post");
  const input = await parseBody(req, createJobSchema);
  return NextResponse.json(
    { data: await jobService.create(user._id, input) },
    { status: 201 },
  );
});
