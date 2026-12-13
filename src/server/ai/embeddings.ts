import "server-only";
import { AppError } from "@/server/lib/errors";
import { getEnv } from "@/server/lib/env";
import { getOpenAI } from "./client";

const BATCH = 100;
const MAX_CHARS = 8000; // ≈2k tokens, far below the model's input limit

export const getEmbeddingModel = () => getEnv().OPENAI_EMBEDDING_MODEL;

/** Embed texts in order. Cheap (~$0.02 per million tokens) and batched. */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  const model = getEmbeddingModel();
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += BATCH) {
    const input = texts.slice(i, i + BATCH).map((t) => t.slice(0, MAX_CHARS) || " ");
    try {
      const res = await getOpenAI().embeddings.create({ model, input });
      // The API returns items with an index; sort defensively so order always matches input.
      out.push(...res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding));
    } catch (err) {
      console.error("OpenAI embeddings failed", {
        status: (err as { status?: number }).status,
        model,
      });
      throw new AppError(
        "INTERNAL",
        "The AI service is unavailable. Please try again shortly.",
      );
    }
  }
  return out;
}
