import Link from "next/link";
import { Building2, MapPin } from "lucide-react";
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from "@/lib/constants";
import { formatSalary, timeAgo } from "@/lib/format";
import type { JobDto } from "@/lib/types/job";

const chip = "rounded-lg bg-secondary px-2.5 py-1 text-sm font-medium";

export function JobCard({ job }: { job: JobDto }) {
  return (
    <li className="rounded-2xl border bg-card p-5 shadow-xs transition-colors hover:border-primary/40">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/jobs/${job.id}`}
              className="text-lg font-semibold hover:underline"
            >
              {job.title}
            </Link>
            {job.isOwner && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-primary">
                Your posting
              </span>
            )}
            {job.status === "closed" && (
              <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                Closed
              </span>
            )}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4" aria-hidden /> {job.company}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden /> {job.location}
            </span>
          </p>
        </div>
        <p className="text-sm italic text-muted-foreground">
          Posted {timeAgo(job.postedAt)}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className={chip}>{JOB_TYPE_LABELS[job.type]}</span>
        <span className={chip}>{WORK_MODE_LABELS[job.workMode]}</span>
        {job.salary && (
          <span className={chip}>
            {formatSalary(job.salary.min, job.salary.max, job.salary.currency)}
          </span>
        )}
      </div>

      {job.skills.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">
          {job.skills.slice(0, 6).map((s) => (
            <li
              key={s}
              className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-medium text-primary"
            >
              {s}
            </li>
          ))}
          {job.skills.length > 6 && (
            <li className="px-1 py-0.5 text-xs text-muted-foreground">
              +{job.skills.length - 6} more
            </li>
          )}
        </ul>
      )}
    </li>
  );
}
