import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ScanSearch } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { ResumeDetailActions } from "@/components/features/resumes/resume-detail-actions";
import { formatBytes, formatDate } from "@/lib/format";
import { resumeIdParamSchema } from "@/lib/validations/resume";
import { AppError } from "@/server/lib/errors";
import { requirePagePermission } from "@/server/lib/auth";
import { analysisService } from "@/server/services/analysis-service";
import { resumeService } from "@/server/services/resume-service";

export const metadata: Metadata = { title: "Resume" };

export default async function ResumeDetailPage({ params }: PageProps<"/resumes/[id]">) {
  const parsed = resumeIdParamSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { user } = await requirePagePermission("resumes:manage");

  let resume;
  try {
    resume = await resumeService.get(user._id, parsed.data.id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  }

  const analysis = await analysisService.latestForResume(user._id, resume.id);

  return (
    <>
      <PageTopbar
        title={resume.title}
        subtitle={`${resume.originalName} · ${formatBytes(resume.sizeBytes)} · Uploaded ${formatDate(resume.createdAt)}`}
      />
      <Panel className="space-y-6">
        <Link
          href="/resumes"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to resumes
        </Link>
        <ResumeDetailActions
          id={resume.id}
          title={resume.title}
          isPrimary={resume.isPrimary}
        />
        <Link
          href={`/analysis/${resume.id}`}
          className="flex items-center gap-4 rounded-2xl border bg-accent/40 p-5 transition-colors hover:border-primary/40"
        >
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-primary">
            <ScanSearch className="size-5" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block font-medium">
              {analysis?.status === "completed" && analysis.score
                ? `AI analysis: ${analysis.score.overall}/100`
                : analysis?.status === "processing"
                  ? "AI analysis in progress…"
                  : "Analyze this resume with AI"}
            </span>
            <span className="block text-sm text-muted-foreground">
              Score, strengths and a concrete improvement plan.
            </span>
          </span>
          <span className="text-sm font-medium text-primary">Open →</span>
        </Link>
        <section className="space-y-2">
          <h2 className="text-base font-medium">
            Extracted text{" "}
            <span className="font-normal text-muted-foreground">
              · {resume.wordCount} words
            </span>
          </h2>
          <p className="text-sm text-muted-foreground">
            This is exactly what our AI will read. If something looks wrong, try uploading
            a different export of your resume.
          </p>
          <pre className="max-h-[480px] overflow-auto whitespace-pre-wrap rounded-xl border bg-accent/40 p-4 font-sans text-sm leading-relaxed">
            {resume.text}
          </pre>
        </section>
      </Panel>
    </>
  );
}
