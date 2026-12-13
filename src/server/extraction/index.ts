import "server-only";
import { createHash } from "node:crypto";
import {
  RESUME_MAX_PDF_PAGES,
  RESUME_MAX_TEXT_CHARS,
  RESUME_MIN_TEXT_CHARS,
} from "@/lib/constants";
import { AppError } from "@/server/lib/errors";

export type ResumeKind = "pdf" | "docx";

export const KIND_META: Record<ResumeKind, { mimeType: string; ext: string }> = {
  pdf: { mimeType: "application/pdf", ext: "pdf" },
  docx: {
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
  },
};

/** Trust the bytes, not the client-supplied name or MIME type. */
export function detectKind(buf: Uint8Array): ResumeKind | null {
  if (buf.length >= 5 && Buffer.from(buf.subarray(0, 5)).toString("latin1") === "%PDF-")
    return "pdf";
  if (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    buf[2] === 0x03 &&
    buf[3] === 0x04
  ) {
    return "docx"; // ZIP container; mammoth rejects non-Word zips below
  }
  return null;
}

/** Collapse whitespace noise from PDF/DOCX extraction while keeping line structure. */
export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/\u0000/g, "")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const hashText = (text: string) => createHash("sha256").update(text).digest("hex");
export const countWords = (text: string) => (text.match(/\S+/g) ?? []).length;

async function extractPdf(buf: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  // Copy: pdf.js transfers/detaches the buffer it is given.
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  if (pdf.numPages > RESUME_MAX_PDF_PAGES) {
    throw new AppError(
      "VALIDATION_ERROR",
      `This PDF has ${pdf.numPages} pages. Resumes can be at most ${RESUME_MAX_PDF_PAGES} pages.`,
    );
  }
  const { text } = await extractText(pdf, { mergePages: true });
  return text;
}

async function extractDocx(buf: Uint8Array): Promise<string> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
  return value;
}

/** Extract + normalize resume text. Throws AppError with a user-facing message on failure. */
export async function extractResumeText(
  buf: Uint8Array,
  kind: ResumeKind,
): Promise<string> {
  let raw: string;
  try {
    raw = kind === "pdf" ? await extractPdf(buf) : await extractDocx(buf);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      "VALIDATION_ERROR",
      "We couldn't read this file. It may be corrupted or password-protected.",
    );
  }
  const text = normalizeText(raw).slice(0, RESUME_MAX_TEXT_CHARS);
  if (text.length < RESUME_MIN_TEXT_CHARS) {
    throw new AppError(
      "VALIDATION_ERROR",
      "We couldn't find readable text in this file. If it's a scanned image, export a text-based PDF or upload a DOCX instead.",
    );
  }
  return text;
}
