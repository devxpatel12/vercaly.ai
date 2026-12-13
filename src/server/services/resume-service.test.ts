import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RESUME_LIMIT } from "@/lib/constants";
import { AppError } from "@/server/lib/errors";

// In-memory storage stand-in (no network, no token).
const blobs = new Map<string, Uint8Array>();
vi.mock("@/server/storage", () => ({
  storage: {
    put: async (key: string, body: Uint8Array) => {
      blobs.set(key, body);
      return key;
    },
    get: async (key: string) => {
      const b = blobs.get(key);
      if (!b) return null;
      return { statusCode: 200, stream: new Blob([b as BlobPart]).stream() };
    },
    remove: async (key: string) => void blobs.delete(key),
  },
}));
// Use the already-connected in-memory mongoose instead of env-based connection.
vi.mock("@/server/db/connect", () => ({ connectDB: async () => mongoose }));

const { resumeService } = await import("./resume-service");
const { Resume } = await import("@/server/db/models/resume");

let mongod: MongoMemoryServer;
const alice = new Types.ObjectId();
const bob = new Types.ObjectId();

function pdfFile(name: string, text: string) {
  const stream = `BT /F1 12 Tf 50 700 Td (${text}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${stream.length}>>stream
${stream}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R/Size 6>>
%%EOF`;
  return new File([pdf], name, { type: "application/pdf" });
}
const text = (n: number) =>
  `Candidate ${n} is a software engineer with strong TypeScript React Node and SQL experience across many projects`;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Resume.init();
}, 120_000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});
beforeEach(async () => {
  await Resume.deleteMany({});
  blobs.clear();
});

describe("resumeService", () => {
  it("uploads, extracts text, stores the file and makes the first resume primary", async () => {
    const r = await resumeService.upload(alice, pdfFile("Alice CV.pdf", text(1)));
    expect(r.title).toBe("Alice CV");
    expect(r.isPrimary).toBe(true);
    expect(blobs.size).toBe(1);
    const detail = await resumeService.get(alice, r.id);
    expect(detail.text).toContain("Candidate 1");
  });

  it("isolates users: bob cannot read, rename, promote, download or delete alice's resume", async () => {
    const r = await resumeService.upload(alice, pdfFile("a.pdf", text(1)));
    const notFound = (p: Promise<unknown>) =>
      expect(p).rejects.toMatchObject({ code: "NOT_FOUND" });
    await notFound(resumeService.get(bob, r.id));
    await notFound(resumeService.rename(bob, r.id, "pwned"));
    await notFound(resumeService.setPrimary(bob, r.id));
    await notFound(resumeService.openFile(bob, r.id));
    await notFound(resumeService.remove(bob, r.id));
    expect(await resumeService.list(bob)).toEqual([]);
    // still intact for alice
    expect((await resumeService.get(alice, r.id)).title).toBe("a");
    expect(blobs.size).toBe(1);
  });

  it("rejects duplicates, non-resume files, and enforces the per-user cap", async () => {
    await resumeService.upload(alice, pdfFile("a.pdf", text(1)));
    await expect(
      resumeService.upload(alice, pdfFile("copy.pdf", text(1))),
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(
      resumeService.upload(
        alice,
        new File(["MZ not a resume"], "x.pdf", { type: "application/pdf" }),
      ),
    ).rejects.toBeInstanceOf(AppError);
    for (let i = 2; i <= RESUME_LIMIT.free; i++) {
      await resumeService.upload(alice, pdfFile(`r${i}.pdf`, text(i)));
    }
    await expect(
      resumeService.upload(alice, pdfFile("over.pdf", text(99))),
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });
    // bob is unaffected by alice's cap
    await resumeService.upload(bob, pdfFile("b.pdf", text(1)));
  });

  it("caps free users at 3 resumes with an upgrade message; pro gets more room", async () => {
    expect(RESUME_LIMIT.free).toBe(3);
    for (let i = 1; i <= 3; i++) {
      await resumeService.upload(alice, pdfFile(`f${i}.pdf`, text(i)), { plan: "free" });
    }
    await expect(
      resumeService.upload(alice, pdfFile("f4.pdf", text(4)), { plan: "free" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/upgrade/i),
    });
    // No plan given → treated as free, never unlimited.
    await expect(
      resumeService.upload(alice, pdfFile("f5.pdf", text(5))),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    // Upgrading lifts the cap; existing resumes are kept.
    const r = await resumeService.upload(alice, pdfFile("p4.pdf", text(4)), {
      plan: "pro",
    });
    expect(r.title).toBe("p4");
    expect(await Resume.countDocuments({ userId: alice })).toBe(4);
  });

  it("only one primary; deleting the primary promotes the latest remaining and removes the blob", async () => {
    const a = await resumeService.upload(alice, pdfFile("a.pdf", text(1)));
    const b = await resumeService.upload(alice, pdfFile("b.pdf", text(2)));
    expect(b.isPrimary).toBe(false);
    await resumeService.setPrimary(alice, b.id);
    let list = await resumeService.list(alice);
    expect(list.filter((r) => r.isPrimary).map((r) => r.id)).toEqual([b.id]);

    await resumeService.remove(alice, b.id);
    expect(blobs.size).toBe(1);
    list = await resumeService.list(alice);
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(a.id);
    expect(list[0].isPrimary).toBe(true);
  });

  it("deleteAllForUser removes every file and record for that user only", async () => {
    await resumeService.upload(alice, pdfFile("a.pdf", text(1)));
    await resumeService.upload(alice, pdfFile("a2.pdf", text(2)));
    await resumeService.upload(bob, pdfFile("b.pdf", text(3)));
    await resumeService.deleteAllForUser(alice);
    expect(await resumeService.list(alice)).toEqual([]);
    expect(await resumeService.list(bob)).toHaveLength(1);
    expect(blobs.size).toBe(1);
  });

  it("treats malformed ids as not found", async () => {
    await expect(resumeService.get(alice, "not-an-id")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});
