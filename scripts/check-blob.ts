/**
 * Verifies Vercel Blob is configured: uploads a tiny private file, reads it back, deletes it.
 * Run: npm run check:blob
 */
import { storage } from "@/server/storage";

async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("✗ BLOB_READ_WRITE_TOKEN is not set in .env");
    process.exit(1);
  }
  const body = new TextEncoder().encode("vercaly blob check");
  const key = await storage.put("healthcheck/check.txt", body, "text/plain");
  console.log("✓ uploaded (private):", key);
  try {
    const res = await storage.get(key);
    if (!res || res.statusCode !== 200) throw new Error("read-back failed");
    const text = await new Response(res.stream).text();
    if (text !== "vercaly blob check") throw new Error("content mismatch");
    console.log("✓ read back matches");
  } finally {
    await storage.remove(key);
    console.log("✓ deleted");
  }
}

main().catch((err) => {
  console.error("✗ Blob check failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
