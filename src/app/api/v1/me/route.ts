import { NextResponse } from "next/server";
import { route, parseBody } from "@/server/lib/api";
import { requireUser } from "@/server/lib/auth";
import { updateMeSchema } from "@/lib/validations/profile";
import { toUserDto, userService } from "@/server/services/user-service";

export const GET = route(async () => {
  const { user } = await requireUser();
  return NextResponse.json({ data: toUserDto(user) });
});

export const PATCH = route(async (req) => {
  const { clerkId } = await requireUser();
  const input = await parseBody(req, updateMeSchema);
  const updated = await userService.updateProfile(clerkId, input);
  return NextResponse.json({ data: toUserDto(updated) });
});

/** Permanently delete the signed-in user's data and Clerk account. */
export const DELETE = route(async () => {
  const { clerkId } = await requireUser();
  await userService.deleteAccount(clerkId);
  return new NextResponse(null, { status: 204 });
});
