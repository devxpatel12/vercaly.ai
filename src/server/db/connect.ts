import "server-only";
import mongoose from "mongoose";
import { getEnv } from "@/server/lib/env";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

// Reuse the connection across hot reloads and serverless invocations.
const globalCache = globalThis as unknown as { _mongoose?: Cache };
const cache: Cache = (globalCache._mongoose ??= { conn: null, promise: null });

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;
  cache.promise ??= mongoose.connect(getEnv().MONGODB_URI, {
    bufferCommands: false,
    serverSelectionTimeoutMS: 5000,
  });
  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null; // allow retry on next request
    // Visible in Vercel runtime logs. Typical causes: Atlas Network Access not allowing
    // Vercel (needs 0.0.0.0/0), wrong credentials, or MONGODB_URI missing/mistyped for the
    // Production environment. Never sent to the client.
    console.error(
      "MongoDB connection failed:",
      err instanceof Error ? `${err.name}: ${err.message}` : err,
    );
    throw err;
  }
  return cache.conn;
}
