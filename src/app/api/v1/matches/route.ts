import { NextResponse } from "next/server";
import { parseQuery, route } from "@/server/lib/api";
import { requireUser } from "@/server/lib/auth";
import { listMatchesQuerySchema } from "@/lib/validations/match";
import { matchService } from "@/server/services/match-service";

export const GET = route(async (req) => {
  const { user } = await requireUser();
  const query = parseQuery(req, listMatchesQuerySchema);
  return NextResponse.json({ data: await matchService.list(user._id, query) });
});
