import "server-only";
import { Types } from "mongoose";
import { ANALYSIS_QUOTA, ANALYSIS_STALE_MS, type Plan } from "@/lib/constants";
import type { AnalysisDto } from "@/lib/types/analysis";
import { AiAnalysisError, analyzeResumeText } from "@/server/ai/analyze-resume";
import { getModel } from "@/server/ai/client";
import { RESUME_ANALYSIS_PROMPT_VERSION } from "@/server/ai/prompts/resume-analysis";
import type { AnalysisDoc } from "@/server/db/models/resume-analysis";
import { AppError, notFound } from "@/server/lib/errors";
import { analysisRepository } from "@/server/repositories/analysis-repository";
import { resumeRepository } from "@/server/repositories/resume-repository";
import { userRepository } from "@/server/repositories/user-repository";
import { SCORING_VERSION, computeHeuristics, computeScore } from "@/server/scoring";

export function toAnalysisDto(a: AnalysisDoc): AnalysisDto {
  return {
    id: String(a._id),
    resumeId: String(a.resumeId),
    status: a.status,
    error: a.error,
    createdAt: a.createdAt.toISOString(),
    score:
      a.score?.overall != null
        ? { overall: a.score.overall, breakdown: a.score.breakdown }
        : undefined,
    result: a.result,
  };
}

const STALE_MESSAGE = "The analysis took too long and was cancelled. Please try again.";

/** A job stuck in "processing" (e.g. the function was killed) is failed and its quota returned. */
async function reapIfStale(a: AnalysisDoc): Promise<AnalysisDoc> {
  if (a.status !== "processing" || Date.now() - a.createdAt.getTime() < ANALYSIS_STALE_MS)
    return a;
  if (await analysisRepository.fail(a._id, a.userId, STALE_MESSAGE)) {
    await userRepository.refundAnalysis(a.userId);
  }
  return { ...a, status: "failed", error: STALE_MESSAGE };
}

type Starter = { _id: Types.ObjectId; plan?: string | null };

export const analysisService = {
  /**
   * Begin (or reuse) an analysis. `run: true` means the caller must schedule `run()`
   * (route handlers use `after()` so the response returns immediately).
   */
  async start(
    user: Starter,
    resumeId: string,
  ): Promise<{ analysis: AnalysisDto; run: boolean }> {
    const resume = await resumeRepository.findByIdForUser(user._id, resumeId);
    if (!resume) throw notFound("Resume");

    const active = await analysisRepository.findProcessing(user._id, resume._id);
    if (active) {
      const current = await reapIfStale(active);
      if (current.status === "processing")
        return { analysis: toAnalysisDto(current), run: false };
    }

    const versions = {
      model: getModel(),
      promptVersion: RESUME_ANALYSIS_PROMPT_VERSION,
      scoringVersion: SCORING_VERSION,
    };
    const reusable = await analysisRepository.findReusable(
      user._id,
      resume._id,
      versions,
    );
    if (reusable) return { analysis: toAnalysisDto(reusable), run: false };

    const limit = ANALYSIS_QUOTA[(user.plan as Plan) ?? "free"] ?? ANALYSIS_QUOTA.free;
    if (!(await userRepository.consumeAnalysis(user._id, limit))) {
      throw new AppError(
        "RATE_LIMITED",
        `You've used all ${limit} analyses for this month.`,
      );
    }

    try {
      const created = await analysisRepository.create({
        resumeId: resume._id,
        userId: user._id,
        status: "processing",
        ...versions,
      });
      return { analysis: toAnalysisDto(created), run: true };
    } catch (err) {
      await userRepository.refundAnalysis(user._id);
      if ((err as { code?: number }).code === 11000) {
        // lost a race with a concurrent request: return the one that won
        const winner = await analysisRepository.findProcessing(user._id, resume._id);
        if (winner) return { analysis: toAnalysisDto(winner), run: false };
      }
      throw err;
    }
  },

  /** Does the actual AI work. Never throws: failures are recorded on the analysis. */
  async run(userId: Types.ObjectId, analysisId: string): Promise<void> {
    const analysis = await analysisRepository.findByIdForUser(userId, analysisId);
    if (!analysis || analysis.status !== "processing") return;

    const fail = async (message: string) => {
      if (await analysisRepository.fail(analysis._id, userId, message)) {
        await userRepository.refundAnalysis(userId);
      }
    };

    try {
      const resume = await resumeRepository.findByIdForUser(
        userId,
        String(analysis.resumeId),
      );
      if (!resume) return await fail("This resume no longer exists.");

      const ai = await analyzeResumeText(resume.text);
      const heuristics = computeHeuristics(
        resume.text,
        ai.result.extracted.skills.length,
      );
      const score = computeScore(heuristics, ai.ratings);
      await analysisRepository.complete(analysis._id, userId, {
        result: ai.result,
        score,
        model: ai.model,
      });
    } catch (err) {
      if (!(err instanceof AiAnalysisError)) {
        console.error(
          "analysis run failed",
          err instanceof Error ? err.message : "unknown",
        );
      }
      await fail(
        err instanceof AiAnalysisError
          ? err.userMessage
          : "Analysis failed. Please try again.",
      );
    }
  },

  async get(userId: Types.ObjectId, id: string): Promise<AnalysisDto> {
    const a = await analysisRepository.findByIdForUser(userId, id);
    if (!a) throw notFound("Analysis");
    return toAnalysisDto(await reapIfStale(a));
  },

  async latestForResume(
    userId: Types.ObjectId,
    resumeId: string,
  ): Promise<AnalysisDto | null> {
    if (!Types.ObjectId.isValid(resumeId)) return null;
    const a = await analysisRepository.latestForResume(
      userId,
      new Types.ObjectId(resumeId),
    );
    return a ? toAnalysisDto(await reapIfStale(a)) : null;
  },

  /** Latest analysis per resume id, for the AI Analysis overview. Stuck jobs are reaped. */
  async latestForUser(userId: Types.ObjectId): Promise<Record<string, AnalysisDto>> {
    const latest = await analysisRepository.latestPerResume(userId);
    const settled = await Promise.all(latest.map(reapIfStale));
    return Object.fromEntries(settled.map((a) => [String(a.resumeId), toAnalysisDto(a)]));
  },

  async listForResume(userId: Types.ObjectId, resumeId: string): Promise<AnalysisDto[]> {
    const resume = await resumeRepository.findByIdForUser(userId, resumeId);
    if (!resume) throw notFound("Resume");
    return (await analysisRepository.listForResume(userId, resume._id)).map(
      toAnalysisDto,
    );
  },

  latestScores: analysisRepository.latestScores,
};
