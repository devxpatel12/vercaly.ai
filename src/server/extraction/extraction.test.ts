import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { AppError } from "@/server/lib/errors";
import { sanitizeFileName } from "@/server/services/resume-service";
import { detectKind, extractResumeText, hashText, normalizeText } from "./index";

const enc = (s: string) => new TextEncoder().encode(s);

/** Minimal single-page PDF with one line of text (xref is rebuilt by pdf.js). */
function makePdf(text: string): Uint8Array {
  const stream = text ? `BT /F1 12 Tf 50 700 Td (${text}) Tj ET` : "";
  return enc(
    `%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${stream.length}>>stream
${stream}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Root 1 0 R/Size 6>>
%%EOF`,
  );
}

async function makeDocx(paragraphs: string[]): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    "word/document.xml",
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs
      .map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`)
      .join("")}</w:body></w:document>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

const LONG =
  "Jane Doe Software Engineer with five years of experience building TypeScript and React applications and APIs";

describe("detectKind", () => {
  it("detects PDF and ZIP/DOCX by magic bytes, ignoring names", () => {
    expect(detectKind(makePdf(LONG))).toBe("pdf");
    expect(detectKind(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0]))).toBe("docx");
  });
  it("rejects everything else (exe, text, empty)", () => {
    expect(detectKind(enc("MZ\x90\x00"))).toBeNull();
    expect(detectKind(enc("hello world"))).toBeNull();
    expect(detectKind(new Uint8Array())).toBeNull();
  });
});

describe("extractResumeText", () => {
  it("extracts text from a PDF", async () => {
    const text = await extractResumeText(makePdf(LONG), "pdf");
    expect(text).toContain("Jane Doe");
    expect(text).toContain("TypeScript");
  });

  it("extracts text from a DOCX", async () => {
    const text = await extractResumeText(
      await makeDocx([LONG, "Skills: SQL, Node.js"]),
      "docx",
    );
    expect(text).toContain("Jane Doe");
    expect(text).toContain("Skills: SQL");
  });

  it("rejects image-only / empty-text PDFs with a helpful message", async () => {
    const err = await extractResumeText(makePdf(""), "pdf").catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.message).toMatch(/readable text/);
  });

  it("rejects corrupted files without leaking internals", async () => {
    const err = await extractResumeText(enc("%PDF-1.4 garbage"), "pdf").catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe("VALIDATION_ERROR");
    const zipErr = await extractResumeText(
      new Uint8Array([0x50, 0x4b, 3, 4, 1, 2]),
      "docx",
    ).catch((e) => e);
    expect(zipErr).toBeInstanceOf(AppError);
  });
});

describe("helpers", () => {
  it("normalizeText collapses noise but keeps lines", () => {
    expect(normalizeText("a\u00a0 b\r\n\r\n\r\n\r\n c  \n")).toBe("a b\n\nc");
  });
  it("hashText is stable", () => {
    expect(hashText("x")).toBe(hashText("x"));
    expect(hashText("x")).not.toBe(hashText("y"));
  });
  it("sanitizeFileName strips paths and control chars", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName('C:\\evil\\re"sume.pdf')).toBe("resume.pdf");
    expect(sanitizeFileName("")).toBe("resume");
    expect(sanitizeFileName("a".repeat(300)).length).toBe(120);
  });
});
