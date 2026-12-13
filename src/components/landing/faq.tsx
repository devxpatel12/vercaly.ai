import { ChevronDown } from "lucide-react";
import { MAX_RESUME_BYTES } from "@/lib/constants";
import { SectionHeading } from "./features";

const FAQS = [
  {
    q: "Is my resume private?",
    a: "Yes. Files are stored privately and are only ever served to you after a sign-in check. You can delete any resume, or your whole account with all its data, at any time.",
  },
  {
    q: "Which file types can I upload?",
    a: `PDF and DOCX, up to ${MAX_RESUME_BYTES / 1024 / 1024} MB. Scanned, image-only PDFs can't be read, so export a text-based PDF or upload a DOCX instead.`,
  },
  {
    q: "How is the score calculated?",
    a: "Part of it is measured directly from your text (sections, contact details, quantified bullets, length and formatting) and part is an AI review of structure, content and impact. Measurable parts are repeatable, so the same resume gets the same score.",
  },
  {
    q: "Will the AI make things up about me?",
    a: "The analysis is grounded in what your resume says. It's instructed not to invent employers, skills or numbers, and it never edits your resume for you. You stay in control of every change.",
  },
  {
    q: "Is it really free?",
    a: "The free plan includes monthly AI analyses, resume storage and full job browsing. Paid plans with higher limits are planned but not available yet.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="border-t bg-card">
      <div className="mx-auto max-w-3xl px-4 py-20 md:px-6 md:py-28">
        <SectionHeading eyebrow="FAQ" title="Questions, answered" />
        <div className="mt-12 divide-y rounded-2xl border bg-background">
          {FAQS.map((f) => (
            <details key={f.q} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left font-medium [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown
                  className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
