import "server-only";
import OpenAI from "openai";
import { getEnv } from "@/server/lib/env";
import { AppError } from "@/server/lib/errors";

let client: OpenAI | undefined;

/** Single OpenAI client. The key never leaves the server. */
export function getOpenAI(): OpenAI {
  if (client) return client;
  const { OPENAI_API_KEY } = getEnv();
  if (!OPENAI_API_KEY) {
    console.error("OPENAI_API_KEY is not set");
    throw new AppError("INTERNAL", "AI is not configured");
  }
  client = new OpenAI({ apiKey: OPENAI_API_KEY, timeout: 45_000, maxRetries: 1 });
  return client;
}

export const getModel = () => getEnv().OPENAI_MODEL;
