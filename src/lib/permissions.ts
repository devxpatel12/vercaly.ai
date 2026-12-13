/**
 * Roles and permissions. Shared by server (enforcement) and client (menus).
 * The UI hides what a role can't use; the server is what actually enforces it.
 */
export const ROLES = ["job_seeker", "recruiter"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  job_seeker: "Job seeker",
  recruiter: "Recruiter",
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  job_seeker: "Upload resumes, get AI feedback, and find jobs that fit you.",
  recruiter: "Post and manage job openings.",
};

export const PERMISSIONS = [
  "jobs:browse",
  "jobs:post",
  "resumes:manage",
  "analysis:run",
  "matches:view",
  "skill-gaps:view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  job_seeker: [
    "jobs:browse",
    "resumes:manage",
    "analysis:run",
    "matches:view",
    "skill-gaps:view",
  ],
  recruiter: ["jobs:browse", "jobs:post"],
};

export const DEFAULT_ROLE: Role = "job_seeker";

/** Users created before roles existed have no role: they are job seekers. */
export function roleOf(user?: { role?: string | null } | null): Role {
  return (ROLES as readonly string[]).includes(user?.role ?? "")
    ? (user!.role as Role)
    : DEFAULT_ROLE;
}

/** An unknown/missing role (stale client data, legacy user) is treated as the default role, never a crash. */
export const can = (role: Role, permission: Permission): boolean =>
  (ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS[DEFAULT_ROLE]).includes(permission);
