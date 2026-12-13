import "server-only";
import { randomUUID } from "node:crypto";
import type { Types } from "mongoose";
import { MAX_RESUME_BYTES, RESUME_LIMIT, type Plan } from "@/lib/constants";
import type { ResumeDetailDto, ResumeSummaryDto } from "@/lib/types/resume";
import type { ResumeSummaryDoc } from "@/server/db/models/resume";
import {
  KIND_META,
  countWords,
  detectKind,
  extractResumeText,
  hashText,
} from "@/server/extraction";
import { AppError, notFound } from "@/server/lib/errors";
import { analysisRepository } from "@/server/repositories/analysis-repository";
import { matchRepository } from "@/server/repositories/match-repository";
import { planRepository } from "@/server/repositories/plan-repository";
import { resumeRepository } from "@/server/repositories/resume-repository";
import { storage } from "@/server/storage";

export function toResumeSummary(r: ResumeSummaryDoc): ResumeSummaryDto {
  return {
    id: String(r._id),
    title: r.title,
    originalName: r.file.originalName,
    mimeType: r.file.mimeType,
    sizeBytes: r.file.sizeBytes,
    wordCount: r.wordCount,
    isPrimary: r.isPrimary,
    createdAt: r.createdAt.toISOString(),
  };
}

/** Strip path components and control characters; keep it short. */
/** Shown when a user is at their stored-resume cap. */
export function resumeLimitMessage(plan: Plan): string {
  const limit = RESUME_LIMIT[plan];
  return plan === "free"
    ? `The Free plan includes ${limit} resumes. Delete one or upgrade your plan to upload more.`
    : `You can store up to ${limit} resumes. Delete one to upload another.`;
}

export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const clean = base.replace(/[\u0000-\u001f\u007f"<>:|?*]/g, "").trim();
  return (clean || "resume").slice(0, 120);
}

const titleFromName = (name: string) =>
  name.replace(/\.(pdf|docx)$/i, "").slice(0, 100) || "Resume";

export const resumeService = {
  async list(userId: Types.ObjectId): Promise<ResumeSummaryDto[]> {
    return (await resumeRepository.listForUser(userId)).map((r) => toResumeSummary(r));
  },

  async get(userId: Types.ObjectId, id: string): Promise<ResumeDetailDto> {
    const r = await resumeRepository.findByIdForUser(userId, id);
    if (!r) throw notFound("Resume");
    return { ...toResumeSummary(r), text: r.text };
  },

  async upload(
    userId: Types.ObjectId,
    file: File,
    opts: { title?: string; plan?: Plan } = {},
  ): Promise<ResumeSummaryDto> {
    const { title, plan = "free" } = opts; // unknown plan → the stricter free limit
    if (file.size === 0) throw new AppError("VALIDATION_ERROR", "The file is empty.");
    if (file.size > MAX_RESUME_BYTES) {
      throw new AppError(
        "VALIDATION_ERROR",
        `File is too large. Maximum size is ${MAX_RESUME_BYTES / 1024 / 1024} MB.`,
      );
    }
    const limit = RESUME_LIMIT[plan];
    if ((await resumeRepository.countForUser(userId)) >= limit) {
      throw new AppError("CONFLICT", resumeLimitMessage(plan));
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectKind(bytes);
    if (!kind)
      throw new AppError("VALIDATION_ERROR", "Only PDF and DOCX files are supported.");

    const text = await extractResumeText(bytes, kind);
    const textHash = hashText(text);
    if (await resumeRepository.existsByHash(userId, textHash)) {
      throw new AppError("CONFLICT", "You've already uploaded this resume.");
    }

    const meta = KIND_META[kind];
    const originalName = sanitizeFileName(file.name);
    const key = await storage.put(
      `resumes/${userId}/${randomUUID()}.${meta.ext}`,
      bytes,
      meta.mimeType,
    );

    try {
      const isFirst = (await resumeRepository.countForUser(userId)) === 0;
      const doc = await resumeRepository.create({
        userId,
        title: title ?? titleFromName(originalName),
        file: {
          storageKey: key,
          originalName,
          mimeType: meta.mimeType,
          sizeBytes: file.size,
        },
        text,
        textHash,
        wordCount: countWords(text),
        isPrimary: isFirst,
      });
      return toResumeSummary(doc);
    } catch (err) {
      await storage.remove(key).catch(() => {}); // don't leave an orphaned private file
      if ((err as { code?: number }).code === 11000) {
        throw new AppError("CONFLICT", "You've already uploaded this resume.");
      }
      throw err;
    }
  },

  async rename(
    userId: Types.ObjectId,
    id: string,
    title: string,
  ): Promise<ResumeSummaryDto> {
    const r = await resumeRepository.updateTitle(userId, id, title);
    if (!r) throw notFound("Resume");
    return toResumeSummary(r);
  },

  async setPrimary(userId: Types.ObjectId, id: string): Promise<ResumeSummaryDto> {
    const r = await resumeRepository.setPrimary(userId, id);
    if (!r) throw notFound("Resume");
    return toResumeSummary(r);
  },

  async remove(userId: Types.ObjectId, id: string): Promise<void> {
    const r = await resumeRepository.findByIdForUser(userId, id);
    if (!r) throw notFound("Resume");
    // Blob first: if it fails we keep the record so the user can retry (no orphaned PII).
    await storage.remove(r.file.storageKey);
    await analysisRepository.deleteAllForResume(userId, r._id);
    await matchRepository.deleteAllForResume(userId, r._id);
    await planRepository.deleteAllForResume(userId, r._id);
    await resumeRepository.deleteByIdForUser(userId, id);
    if (r.isPrimary) {
      const next = await resumeRepository.latestForUser(userId);
      if (next) await resumeRepository.markPrimary(userId, next._id);
    }
  },

  /** Ownership-checked download: streams the private blob. */
  async openFile(userId: Types.ObjectId, id: string) {
    const r = await resumeRepository.findByIdForUser(userId, id);
    if (!r) throw notFound("Resume");
    const blob = await storage.get(r.file.storageKey);
    if (!blob || blob.statusCode !== 200) throw notFound("File");
    return {
      stream: blob.stream,
      mimeType: r.file.mimeType,
      fileName: r.file.originalName,
      size: r.file.sizeBytes,
    };
  },

  /** Account deletion: remove every stored file and record for the user. */
  async deleteAllForUser(userId: Types.ObjectId): Promise<void> {
    const keys = await resumeRepository.storageKeysForUser(userId);
    await Promise.all(keys.map((k) => storage.remove(k)));
    await analysisRepository.deleteAllForUser(userId);
    await matchRepository.deleteAllForUser(userId);
    await planRepository.deleteAllForUser(userId);
    await resumeRepository.deleteAllForUser(userId);
  },
};
