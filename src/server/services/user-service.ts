import "server-only";
import { clerkClient, currentUser } from "@clerk/nextjs/server";
import {
  userRepository,
  type ClerkUserFields,
} from "@/server/repositories/user-repository";
import type { UserDoc } from "@/server/db/models/user";
import type { UpdateMeInput } from "@/lib/validations/profile";
import { AppError } from "@/server/lib/errors";
import { effectivePlan } from "@/lib/billing";
import { roleOf, type Role } from "@/lib/permissions";
import { jobService } from "@/server/services/job-service";
import { resumeService } from "@/server/services/resume-service";

export type UserDto = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string;
  profile: {
    headline: string;
    location: string;
    targetRoles: string[];
    experienceLevel: string;
    desiredJobTypes: string[];
    skills: string[];
  };
  role: Role;
  plan: string;
  onboardingCompleted: boolean;
};

export function toUserDto(u: UserDoc): UserDto {
  return {
    id: String(u._id),
    email: u.email,
    name: u.name ?? "",
    avatarUrl: u.avatarUrl ?? "",
    profile: {
      headline: u.profile?.headline ?? "",
      location: u.profile?.location ?? "",
      targetRoles: u.profile?.targetRoles ?? [],
      experienceLevel: u.profile?.experienceLevel ?? "student",
      desiredJobTypes: u.profile?.desiredJobTypes ?? [],
      skills: u.profile?.skills ?? [],
    },
    role: roleOf(u),
    plan: u.plan ?? "free",
    onboardingCompleted: u.onboardingCompleted ?? false,
  };
}

/** Map a Clerk user payload (SDK object or webhook data) to our stored fields. */
export function mapClerkFields(c: {
  primaryEmail?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  imageUrl?: string | null;
}): ClerkUserFields {
  return {
    email: c.primaryEmail ?? "",
    name: [c.firstName, c.lastName].filter(Boolean).join(" "),
    avatarUrl: c.imageUrl ?? "",
  };
}

/**
 * Everything downstream reads `user.plan`, so expiry is applied once, here: an expired Pro user
 * is Free from this point on without needing a background job to downgrade them.
 */
function withEffectivePlan(u: UserDoc): UserDoc {
  return { ...u, plan: effectivePlan(u.plan, u.planExpiresAt) };
}

export const userService = {
  /** Return the local user, creating it from Clerk on first request. */
  async getOrProvision(clerkId: string): Promise<UserDoc> {
    const existing = await userRepository.findByClerkId(clerkId);
    if (existing) return withEffectivePlan(existing as UserDoc);

    const clerkUser = await currentUser();
    if (!clerkUser || clerkUser.id !== clerkId) {
      throw new AppError("UNAUTHORIZED", "Authentication required");
    }
    const primary = clerkUser.emailAddresses.find(
      (e) => e.id === clerkUser.primaryEmailAddressId,
    );
    const created = await userRepository.upsertFromClerk(
      clerkId,
      mapClerkFields({
        primaryEmail: primary?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress,
        firstName: clerkUser.firstName,
        lastName: clerkUser.lastName,
        imageUrl: clerkUser.imageUrl,
      }),
    );
    return created as UserDoc;
  },

  async updateProfile(clerkId: string, input: UpdateMeInput): Promise<UserDoc> {
    const set: Record<string, unknown> = {};
    if (input.name !== undefined) set.name = input.name;
    if (input.role !== undefined) set.role = input.role;
    for (const key of [
      "headline",
      "location",
      "targetRoles",
      "experienceLevel",
      "desiredJobTypes",
      "skills",
    ] as const) {
      if (input[key] !== undefined) set[`profile.${key}`] = input[key];
    }
    if (input.completeOnboarding) set.onboardingCompleted = true;

    if (Object.keys(set).length === 0) {
      return this.getOrProvision(clerkId);
    }
    const updated = await userRepository.updateByClerkId(clerkId, set);
    if (!updated) throw new AppError("NOT_FOUND", "User not found");
    return withEffectivePlan(updated as UserDoc);
  },

  /** Webhook sync: only touches users we already know; first request provisions the rest. */
  async syncFromClerk(clerkId: string, fields: ClerkUserFields) {
    await userRepository.upsertFromClerk(clerkId, fields);
  },

  /** Delete all app data for the user, then the Clerk account. Later phases extend this. */
  async deleteAccount(clerkId: string) {
    await this.purgeData(clerkId);
    const client = await clerkClient();
    await client.users.deleteUser(clerkId);
  },

  /** Webhook path: the Clerk account is already gone. */
  async purgeData(clerkId: string) {
    const user = await userRepository.findByClerkId(clerkId);
    if (user) {
      await resumeService.deleteAllForUser(user._id); // files first, then user record
      await jobService.deleteAllForOwner(user._id);
    }
    await userRepository.deleteByClerkId(clerkId);
  },
};
