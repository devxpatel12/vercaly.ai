import "server-only";
import { del, get, put } from "@vercel/blob";
import { AppError } from "@/server/lib/errors";
import { getEnv } from "@/server/lib/env";

/**
 * Private file storage (Vercel Blob). Files are never publicly addressable:
 * every read goes through an ownership-checked route handler that streams the blob.
 */
function token(): string {
  const t = getEnv().BLOB_READ_WRITE_TOKEN;
  if (!t) {
    console.error("BLOB_READ_WRITE_TOKEN is not set");
    throw new AppError("INTERNAL", "File storage is not configured");
  }
  return t;
}

export const storage = {
  /** Returns the stored pathname (use it as the storage key). */
  async put(key: string, body: Uint8Array, contentType: string): Promise<string> {
    const res = await put(key, Buffer.from(body), {
      access: "private",
      contentType,
      addRandomSuffix: true,
      token: token(),
    });
    return res.pathname;
  },

  async get(key: string) {
    return get(key, { access: "private", token: token() });
  },

  /** Idempotent: deleting a missing blob is not an error. */
  async remove(key: string): Promise<void> {
    await del(key, { token: token() });
  },
};
