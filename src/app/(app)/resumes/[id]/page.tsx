import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { AnalysisPanel } from "@/components/features/analysis/analysis-panel";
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
        <AnalysisPanel resumeId={resume.id} initial={analysis} />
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
