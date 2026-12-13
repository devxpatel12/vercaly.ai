import "server-only";
import { AI_MAX_RESUME_CHARS } from "@/lib/constants";
import { getModel, getOpenAI } from "./client";
import {
  RESUME_ANALYSIS_SYSTEM,
  buildResumeAnalysisUserMessage,
} from "./prompts/resume-analysis";
import { aiAnalysisJsonSchema, aiAnalysisSchema, sanitizeAnalysis } from "./schemas";

export class AiAnalysisError extends Error {
  constructor(
    message: string,
    /** Safe to show to the user. */
    readonly userMessage: string,
  ) {
    super(message);
    this.name = "AiAnalysisError";
  }
}

/** Ask the model to review one resume. Output is schema-validated and bounded. */
export async function analyzeResumeText(text: string) {
  const model = getModel();
  let completion;
  try {
    completion = await getOpenAI().chat.completions.create({
      model,
      temperature: 0.2,
      max_completion_tokens: 3000,
      messages: [
        { role: "system", content: RESUME_ANALYSIS_SYSTEM },
        {
          role: "user",
          content: buildResumeAnalysisUserMessage(text.slice(0, AI_MAX_RESUME_CHARS)),
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "resume_analysis",
          strict: true,
          schema: aiAnalysisJsonSchema(),
        },
      },
    });
  } catch (err) {
    // Log the status only: never the request body (it contains the resume).
    const status = (err as { status?: number }).status;
    console.error("OpenAI request failed", { status, model });
    throw new AiAnalysisError(
      `OpenAI request failed (${status ?? "network"})`,
      status === 429
        ? "The AI service is busy right now. Please try again in a minute."
        : "The AI service is unavailable. Please try again shortly.",
    );
  }

  const choice = completion.choices[0];
  if (choice?.message.refusal || !choice?.message.content) {
    throw new AiAnalysisError(
      "Model refused or returned empty content",
      "The AI couldn't analyze this resume.",
    );
  }
  if (choice.finish_reason === "length") {
    throw new AiAnalysisError(
      "Model output truncated",
      "The analysis was too long to complete. Please try again.",
    );
  }

  let parsed;
  try {
    parsed = aiAnalysisSchema.parse(JSON.parse(choice.message.content));
  } catch {
    throw new AiAnalysisError(
      "Model returned invalid JSON for the schema",
      "The AI returned an unexpected response. Please try again.",
    );
  }

  console.info("resume analysis done", {
    model,
    promptTokens: completion.usage?.prompt_tokens,
    completionTokens: completion.usage?.completion_tokens,
  });
  return { model, ...sanitizeAnalysis(parsed) };
}
