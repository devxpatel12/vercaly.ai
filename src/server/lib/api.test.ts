import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AppError } from "./errors";

// `connection()` only works inside a Next request; stub it so the wrapper can run in isolation.
vi.mock("next/server", async (orig) => ({
  ...(await orig<typeof import("next/server")>()),
  connection: async () => {},
}));
import { parseBody, route } from "./api";

const req = (body: string) => new Request("http://x.test/api", { method: "POST", body });

describe("route wrapper", () => {
  it("passes through successful responses", async () => {
    const res = await route(async () => Response.json({ ok: true }))(req(""), {});
    expect(res.status).toBe(200);
  });

  it("maps AppError to the standard error shape", async () => {
    const res = await route(async () => {
      throw new AppError("NOT_FOUND", "Resume not found");
    })(req(""), {});
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: { code: "NOT_FOUND", message: "Resume not found" },
    });
  });

  it("maps validation failures to 422 with details", async () => {
    const res = await route(async (r) => {
      await parseBody(r, z.object({ title: z.string().min(1) }));
      return Response.json({});
    })(req(JSON.stringify({ title: "" })), {});
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details[0].path).toBe("title");
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await route(async (r) => {
      await parseBody(r, z.object({}));
      return Response.json({});
    })(req("{nope"), {});
    expect(res.status).toBe(400);
  });

  it("hides internal error details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await route(async () => {
      throw new Error("secret db password leaked");
    })(req(""), {});
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("secret");
  });
});
