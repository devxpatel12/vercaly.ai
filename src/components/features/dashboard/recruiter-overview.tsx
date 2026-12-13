import Link from "next/link";
import { ClipboardList, Plus } from "lucide-react";
import { JobCard } from "@/components/features/jobs/job-card";
import { EmptyState } from "@/components/shared/empty-state";
import { buttonVariants } from "@/components/ui/button";
import { MAX_ACTIVE_POSTINGS_PER_USER } from "@/lib/constants";
import type { JobListDto } from "@/lib/types/job";

/** Recruiter dashboard: their postings at a glance. */
export function RecruiterOverview({
  postings,
  activeCount,
}: {
  postings: JobListDto;
  activeCount: number;
}) {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total postings" value={postings.total} />
        <Stat
          label="Active"
          value={activeCount}
          hint={`of ${MAX_ACTIVE_POSTINGS_PER_USER} allowed`}
        />
        <Stat label="Closed" value={Math.max(0, postings.total - activeCount)} />
      </div>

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

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-xs">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
