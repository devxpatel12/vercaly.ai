"use client";

import Link from "next/link";
import { Bookmark, BookmarkCheck, Building2, MapPin, X } from "lucide-react";
import { MatchBadge } from "@/components/features/dashboard/match-badge";
import { Button } from "@/components/ui/button";
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from "@/lib/constants";
import { formatSalary, timeAgo } from "@/lib/format";
import type { MatchDto } from "@/lib/types/match";
import { useMatchStatus } from "./use-match-status";

const chip = "rounded-md bg-secondary px-2 py-0.5 text-xs font-medium";

export function MatchCard({ match }: { match: MatchDto }) {
  const setStatus = useMatchStatus();
  const { job } = match;
  const saved = match.status === "saved";

  return (
    <li className="rounded-2xl border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            href={`/jobs/${job.id}`}
            className="text-lg font-semibold tracking-tight hover:text-primary"
          >
            {job.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="size-4" aria-hidden /> {job.company}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden /> {job.location}
            </span>
            <span className="italic">Posted {timeAgo(job.postedAt)}</span>
          </p>
        </div>
        <MatchBadge score={match.score} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className={chip}>{JOB_TYPE_LABELS[job.type]}</span>
        <span className={chip}>{WORK_MODE_LABELS[job.workMode]}</span>
        {job.salary && (
          <span className={chip}>
            {formatSalary(job.salary.min, job.salary.max, job.salary.currency)}
          </span>
        )}
      </div>

      {match.explanation && (
        <p className="mt-4 rounded-xl bg-brand-soft/60 p-3 text-sm leading-relaxed">
          {match.explanation}
        </p>
      )}

      {(match.matchedSkills.length > 0 || match.missingSkills.length > 0) && (
        <div className="mt-4 space-y-2 text-sm">
          {match.matchedSkills.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-medium text-success">You have</span>
              {match.matchedSkills.map((s) => (
                <span
                  key={s}
                  className="rounded-md bg-success-soft px-2 py-0.5 text-xs font-medium text-success"
                >
                  {s}
                </span>
              ))}
            </p>
          )}
          {match.missingSkills.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-medium text-muted-foreground">To build</span>
              {match.missingSkills.map((s) => (
                <span
                  key={s}
                  className="rounded-md border px-2 py-0.5 text-xs font-medium text-muted-foreground"
                >
                  {s}
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
        <Link
          href={`/jobs/${job.id}`}
          className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          View job
        </Link>
        <Button
          variant="outline"
          onClick={() =>
            setStatus(
              match.id,
              saved ? "new" : "saved",
              saved ? "Removed from saved." : "Saved.",
            )
          }
        >
          {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />}
          {saved ? "Saved" : "Save"}
        </Button>
        <Button
          variant="ghost"
          onClick={() => setStatus(match.id, "dismissed", "Hidden from your matches.")}
        >
          <X aria-hidden /> Not interested
        </Button>
      </div>
    </li>
  );
}
