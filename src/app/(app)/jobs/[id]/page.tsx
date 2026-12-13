import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, MapPin } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { JobOwnerActions } from "@/components/features/jobs/job-owner-actions";
import { buttonVariants } from "@/components/ui/button";
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from "@/lib/constants";
import { formatSalary, timeAgo } from "@/lib/format";
import { jobIdParamSchema } from "@/lib/validations/job";
import { can, roleOf } from "@/lib/permissions";
import { requirePageUser } from "@/server/lib/auth";
import { AppError } from "@/server/lib/errors";
import { jobService } from "@/server/services/job-service";
import { matchService } from "@/server/services/match-service";
import { MatchBadge } from "@/components/features/dashboard/match-badge";

export const metadata: Metadata = { title: "Job" };

const chip = "rounded-lg bg-secondary px-2.5 py-1 text-sm font-medium";

export default async function JobDetailPage({ params }: PageProps<"/jobs/[id]">) {
  const parsed = jobIdParamSchema.safeParse(await params);
  if (!parsed.success) notFound();
  const { user } = await requirePageUser();

  let job;
  try {
    job = await jobService.get(user._id, parsed.data.id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") notFound();
    throw err;
  }

  const fit = can(roleOf(user), "matches:view")
    ? await matchService.forJob(user._id, parsed.data.id)
    : null;

  return (
    <>
      <PageTopbar title={job.title} subtitle={`${job.company} · ${job.location}`} />
      <Panel className="space-y-6">
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Back to jobs
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="size-4" aria-hidden /> {job.company}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden /> {job.location}
              </span>
              <span className="italic">Posted {timeAgo(job.postedAt)}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <span className={chip}>{JOB_TYPE_LABELS[job.type]}</span>
              <span className={chip}>{WORK_MODE_LABELS[job.workMode]}</span>
              {job.salary && (
                <span className={chip}>
                  {formatSalary(job.salary.min, job.salary.max, job.salary.currency)}
                </span>
              )}
              {job.status === "closed" && (
                <span className="rounded-lg bg-destructive/10 px-2.5 py-1 text-sm font-semibold text-destructive">
                  Closed
                </span>
              )}
            </div>
          </div>

          {job.applyUrl && job.status === "active" ? (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className={buttonVariants({ size: "lg" })}
            >
              Apply <ExternalLink aria-hidden />
            </a>
          ) : (
            <p className="max-w-[240px] text-sm text-muted-foreground">
              {job.status === "closed"
                ? "This posting is closed."
                : "No application link was provided for this listing."}
            </p>
          )}
        </div>

        {job.isOwner && (
          <section
            aria-label="Manage posting"
            className="rounded-xl border bg-accent/40 p-4"
          >
            <p className="mb-3 text-sm font-medium">This is your posting</p>
            <JobOwnerActions id={job.id} status={job.status} />
          </section>
        )}

        {fit && (
          <section
            aria-label="Your fit"
            className="space-y-3 rounded-xl border bg-brand-soft/40 p-4"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Your fit</h2>
              <MatchBadge score={fit.score} />
            </div>
            {fit.explanation && (
              <p className="text-[15px] leading-relaxed">{fit.explanation}</p>
            )}
            {fit.missingSkills.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Skills to build: {fit.missingSkills.join(", ")}
              </p>
            )}
          </section>
        )}

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">About the role</h2>
          {/* Plain text only: rendered as text, never as HTML. */}
          <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
            {job.description}
          </p>
        </section>

        {job.requirements.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Requirements</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[15px]">
              {job.requirements.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </section>
        )}

        {job.skills.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Skills</h2>
            <ul className="flex flex-wrap gap-2">
              {job.skills.map((s) => (
                <li
                  key={s}
                  className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium text-primary"
                >
                  {s}
                </li>
              ))}
            </ul>
          </section>
        )}
      </Panel>
    </>
  );
}
