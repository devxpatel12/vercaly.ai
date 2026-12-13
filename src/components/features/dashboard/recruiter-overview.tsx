import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { JobCard } from "@/components/features/jobs/job-card";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { MAX_ACTIVE_POSTINGS_PER_USER, STRONG_MATCH_SCORE } from "@/lib/constants";
import type { RecruiterSummaryDto } from "@/lib/types/dashboard";
import type { JobListDto } from "@/lib/types/job";

/** Recruiter dashboard: their postings at a glance. */
export function RecruiterOverview({
  postings,
  summary,
}: {
  postings: JobListDto;
  summary: RecruiterSummaryDto;
}) {
  const { postings: counts, interest } = summary;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total postings"
          value={counts.total}
          hint={counts.closed > 0 ? `${counts.closed} closed` : undefined}
        />
        <StatCard
          label="Active"
          value={counts.active}
          hint={`of ${MAX_ACTIVE_POSTINGS_PER_USER} allowed`}
        />
        <StatCard
          label="Seeker matches"
          value={interest.matches}
          hint="Across your active postings"
        />
        <StatCard
          label="Strong matches"
          value={interest.strong}
          hint={`Score ${STRONG_MATCH_SCORE}%+`}
        />
      </div>

      {interest.topPostings.length > 0 && (
        <section
          aria-labelledby="most-matched"
          className="rounded-2xl border bg-card p-5 shadow-xs"
        >
          <h2 id="most-matched" className="text-lg font-semibold tracking-tight">
            Most-matched postings
          </h2>
          <ul className="mt-3 divide-y">
            {interest.topPostings.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/jobs/${p.id}`}
                  className="flex items-center justify-between gap-3 py-3 text-sm hover:text-primary"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.title}</span>
                    <span className="block truncate text-muted-foreground">
                      {p.company}
                    </span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {p.matches} match{p.matches === 1 ? "" : "es"} · {p.strong} strong
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-postings" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="recent-postings" className="text-2xl font-semibold tracking-tight">
            Your recent postings
          </h2>
          <div className="flex gap-2">
            {postings.total > postings.items.length && (
              <Link
                href="/jobs?mine=1"
                className={buttonVariants({ variant: "outline" })}
              >
                View all
              </Link>
            )}
            <Link href="/jobs/new" className={buttonVariants()}>
              <Plus aria-hidden /> Post a job
            </Link>
          </div>
        </div>

        {postings.items.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="You haven't posted any jobs"
            description="Post a role and it will be visible to every job seeker on Vercaly. They are matched to it by skills and resume."
            action={
              <Link href="/jobs/new" className={buttonVariants()}>
                Post your first job
              </Link>
            }
          />
        ) : (
          <ul className="space-y-4">
            {postings.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
