import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getOrProvision = vi.fn();
const redirect = vi.fn((to: string) => {
  throw new Error(`REDIRECT:${to}`);
});
vi.mock("@clerk/nextjs/server", () => ({ auth: () => auth() }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => redirect(to) }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/server/services/user-service", () => ({
  userService: { getOrProvision: (id: string) => getOrProvision(id) },
}));

const { requirePermission, requirePagePermission } = await import("./auth");

const signedInAs = (role?: string) => {
  auth.mockResolvedValue({ userId: "clerk_1" });
  getOrProvision.mockResolvedValue({ _id: "u1", role });
};

beforeEach(() => {
  auth.mockReset();
  getOrProvision.mockReset();
  redirect.mockClear();
});

describe("requirePermission (API)", () => {
  it("401 when signed out", async () => {
    auth.mockResolvedValue({ userId: null });
    await expect(requirePermission("jobs:post")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("403 when the role lacks the permission", async () => {
    signedInAs("job_seeker");
    await expect(requirePermission("jobs:post")).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
    signedInAs("recruiter");
    await expect(requirePermission("resumes:manage")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    await expect(requirePermission("matches:view")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("allows the permission, and treats a missing role as job seeker", async () => {
    signedInAs("recruiter");
    await expect(requirePermission("jobs:post")).resolves.toMatchObject({
      clerkId: "clerk_1",
    });
    signedInAs(undefined);
    await expect(requirePermission("resumes:manage")).resolves.toBeDefined();
    await expect(requirePermission("jobs:post")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});

describe("requirePagePermission (pages)", () => {
  it("sends signed-out users to sign-in and wrong-role users to the dashboard", async () => {
    auth.mockResolvedValue({ userId: null });
    await expect(requirePagePermission("jobs:post")).rejects.toThrow("REDIRECT:/sign-in");
    signedInAs("job_seeker");
    await expect(requirePagePermission("jobs:post")).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
    signedInAs("recruiter");
    await expect(requirePagePermission("resumes:manage")).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
  });

  it("lets the right role through", async () => {
    signedInAs("recruiter");
    await expect(requirePagePermission("jobs:post")).resolves.toBeDefined();
  });
});
