import { NextResponse } from "next/server";
import { route } from "@/server/lib/api";
import { connectDB } from "@/server/db/connect";

/** Liveness probe. `db` reports connectivity without failing the probe. */
export const GET = route(async () => {
  let db: "up" | "down" | "unconfigured" = "unconfigured";
  if (process.env.MONGODB_URI) {
    try {
      const conn = await connectDB();
      await conn.connection.db?.admin().ping();
      db = "up";
    } catch {
      db = "down";
    }
  }
  return NextResponse.json({ status: "ok", db, time: new Date().toISOString() });
});
