import { NextResponse } from "next/server";
import { can, roleOf } from "@/lib/permissions";
import type { DashboardDto } from "@/lib/types/dashboard";
import { route } from "@/server/lib/api";
import { requireUser } from "@/server/lib/auth";
import { dashboardService } from "@/server/services/dashboard-service";

/** Role-specific dashboard summary, aggregated from the caller's own data. */
export const GET = route(async () => {
  const { user } = await requireUser();
  const data: DashboardDto = can(roleOf(user), "jobs:post")
    ? { role: "recruiter", summary: await dashboardService.recruiter(user._id) }
    : { role: "job_seeker", summary: await dashboardService.seeker(user) };
  return NextResponse.json({ data });
});
