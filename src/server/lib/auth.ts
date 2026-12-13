import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { AppError } from "./errors";
import { can, roleOf, type Permission } from "@/lib/permissions";
import { userService } from "@/server/services/user-service";

/** For route handlers: 401 if signed out, otherwise the local user document. */
export async function requireUser() {
  // Opt this request into dynamic rendering before any DB access: the Mongo driver reads
  // `new Date()` internally, which Next flags if it runs during prerendering.
  await connection();
  const { userId } = await auth();
  if (!userId) throw new AppError("UNAUTHORIZED", "Authentication required");
  const user = await userService.getOrProvision(userId);
  return { clerkId: userId, user };
}

/**
 * For pages and layouts: a missing/expired session goes to sign-in instead of
 * surfacing as an error screen. Route handlers keep using `requireUser` (JSON 401).
 */
export async function requirePageUser() {
  try {
    return await requireUser();
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHORIZED") redirect("/sign-in");
    throw err;
  }
}

/** For route handlers: 401 if signed out, 403 if the user's role lacks the permission. */
export async function requirePermission(permission: Permission) {
  const result = await requireUser();
  if (!can(roleOf(result.user), permission)) {
    throw new AppError("FORBIDDEN", "Your account type can't do this.");
  }
  return result;
}

/** For pages: signed-out goes to sign-in; a role without the permission goes to the dashboard. */
export async function requirePagePermission(permission: Permission) {
  const result = await requirePageUser();
  if (!can(roleOf(result.user), permission)) redirect("/dashboard");
  return result;
}
