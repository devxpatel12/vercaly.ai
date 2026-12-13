import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Eye } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { AnalysisPanel } from "@/components/features/analysis/analysis-panel";
import { buttonVariants } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { resumeIdParamSchema } from "@/lib/validations/resume";
import { requirePagePermission } from "@/server/lib/auth";
import { AppError } from "@/server/lib/errors";
import { analysisService } from "@/server/services/analysis-service";
import { resumeService } from "@/server/services/resume-service";

export const metadata: Metadata = { title: "Resume analysis" };

export default async function ResumeAnalysisPage({
  params,
}: PageProps<"/analysis/[id]">) {
  const parsed = resumeIdParamSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { user } = await requirePagePermission("analysis:run");

  let resume;
  try {
    resume = await resumeService.get(user._id, parsed.data.id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  }

  const [latest, history] = await Promise.all([
    analysisService.latestForResume(user._id, resume.id),
    analysisService.listForResume(user._id, resume.id),
  ]);
  const scored = history.filter((a) => a.status === "completed" && a.score);

  return (
    <>
      <PageTopbar title={resume.title} subtitle="AI analysis" />
      <Panel className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/analysis"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> All analyses
          </Link>
          <div className="flex gap-2">
            <Link
              href={`/resumes/${resume.id}`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Eye aria-hidden /> View text
            </Link>
            <a
              href={`/api/v1/resumes/${resume.id}/file`}
              className={buttonVariants({ variant: "outline" })}
            >
              <Download aria-hidden /> Download
            </a>
          </div>
        </div>

        <AnalysisPanel resumeId={resume.id} initial={latest} />

        {scored.length > 1 && (
          <section aria-labelledby="history-h" className="space-y-3">
            <h2 id="history-h" className="text-base font-semibold">
              Score history
            </h2>
            <ul className="divide-y overflow-hidden rounded-2xl border">
              {scored.map((a, i) => {
                const prev = scored[i + 1]?.score?.overall;
                const delta = prev != null ? a.score!.overall - prev : null;
                return (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 bg-card px-5 py-3 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {formatDate(a.createdAt)}
                    </span>
                    <span className="flex items-center gap-3">
                      {delta != null && delta !== 0 && (
                        <span className={delta > 0 ? "text-success" : "text-destructive"}>
                          {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}
                        </span>
                      )}
                      <span className="font-semibold tabular-nums">
                        {a.score!.overall}/100
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </Panel>
    </>
  );
}
