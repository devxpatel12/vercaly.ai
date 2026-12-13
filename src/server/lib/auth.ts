import "server-only";
import { auth } from "@clerk/nextjs/server";
import { AppError } from "./errors";
import { userService } from "@/server/services/user-service";

/** For route handlers: 401 if signed out, otherwise the local user document. */
export async function requireUser() {
  const { userId } = await auth();
  if (!userId) throw new AppError("UNAUTHORIZED", "Authentication required");
  const user = await userService.getOrProvision(userId);
  return { clerkId: userId, user };
}
