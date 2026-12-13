import type { Metadata } from "next";
import Link from "next/link";
import { BriefcaseBusiness, Plus, SearchX } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { JobCard } from "@/components/features/jobs/job-card";
import { JobFilters } from "@/components/features/jobs/job-filters";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { listJobsQuerySchema, type ListJobsQuery } from "@/lib/validations/job";
import { can, roleOf } from "@/lib/permissions";
import { requirePageUser } from "@/server/lib/auth";
import { jobService } from "@/server/services/job-service";

export const metadata: Metadata = { title: "Jobs" };

function hrefFor(query: ListJobsQuery, over: Partial<{ page: number; mine: boolean }>) {
  const p = new URLSearchParams();
  const mine = over.mine ?? query.mine;
  if (mine) p.set("mine", "1");
  if (query.q) p.set("q", query.q);
  if (query.type) p.set("type", query.type);
  if (query.workMode) p.set("workMode", query.workMode);
  if (query.location) p.set("location", query.location);
  if (query.skills.length) p.set("skills", query.skills.join(","));
  if (query.sort !== "newest") p.set("sort", query.sort);
  if (over.page && over.page > 1) p.set("page", String(over.page));
  const s = p.toString();
  return s ? `/jobs?${s}` : "/jobs";
}

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  // Bad/hand-edited URLs fall back to defaults instead of erroring.
  const query = listJobsQuerySchema.safeParse(raw).data ?? listJobsQuerySchema.parse({});

  const { user } = await requirePageUser();
  const canPost = can(roleOf(user), "jobs:post");
  if (query.mine && !canPost) query.mine = false;
  const list = await jobService.list(user._id, query);
  const filtered = !!(
    query.q ||
    query.type ||
    query.workMode ||
    query.location ||
    query.skills.length
  );

  const tab = (active: boolean) =>
    cn(
      "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
      active
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );

  return (
    <>
      <PageTopbar
        title={query.mine ? "My postings" : "Jobs"}
        subtitle={`${list.total} ${query.mine ? "posting" : "job"}${list.total === 1 ? "" : "s"}${filtered ? " match your filters" : ""}`}
      />
      <Panel className="space-y-5">
        {canPost && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Job lists"
              className="flex gap-1 rounded-xl bg-secondary p-1"
            >
              <Link
                href="/jobs"
                className={tab(!query.mine)}
                aria-current={!query.mine ? "page" : undefined}
              >
                All jobs
              </Link>
              <Link
                href="/jobs?mine=1"
                className={tab(query.mine)}
                aria-current={query.mine ? "page" : undefined}
              >
                My postings
              </Link>
            </nav>
            <Link href="/jobs/new" className={buttonVariants()}>
              <Plus aria-hidden /> Post a job
            </Link>
          </div>
        )}

        {/* Keyed by the active filters so back/forward navigation resets the inputs. */}
        <JobFilters key={hrefFor(query, {})} query={query}>
          {list.items.length === 0 ? (
            filtered ? (
              <EmptyState
                icon={SearchX}
                title="No jobs match these filters"
                description="Try a broader search or remove a filter."
                action={
                  <Link
                    href={query.mine ? "/jobs?mine=1" : "/jobs"}
                    className={buttonVariants({ variant: "outline" })}
                  >
                    Clear filters
                  </Link>
                }
              />
            ) : query.mine ? (
              <EmptyState
                icon={BriefcaseBusiness}
                title="You haven't posted any jobs"
                description="Post a role and it will be visible to other Vercaly users."
                action={
                  <Link href="/jobs/new" className={buttonVariants()}>
                    Post a job
                  </Link>
                }
              />
            ) : (
              <EmptyState
                icon={BriefcaseBusiness}
                title="No jobs yet"
                description="Be the first to post a job."
              />
            )
          ) : (
            <>
              <ul className="space-y-4">
                {list.items.map((job) => (
                  <JobCard key={job.id} job={job} />
                ))}
              </ul>
              {list.pageCount > 1 && (
                <nav
                  aria-label="Pagination"
                  className="flex items-center justify-between border-t pt-4"
                >
                  <p className="text-sm font-medium">
                    Page {list.page} of {list.pageCount}
                  </p>
                  <div className="flex gap-3">
                    {list.page > 1 ? (
                      <Link
                        href={hrefFor(query, { page: list.page - 1 })}
                        className={buttonVariants({ variant: "outline" })}
                      >
                        Previous
                      </Link>
                    ) : (
                      <span
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "pointer-events-none opacity-50",
                        )}
                        aria-disabled="true"
                      >
                        Previous
                      </span>
                    )}
                    {list.page < list.pageCount ? (
                      <Link
                        href={hrefFor(query, { page: list.page + 1 })}
                        className={buttonVariants({ variant: "outline" })}
                      >
                        Next
                      </Link>
                    ) : (
                      <span
                        className={cn(
                          buttonVariants({ variant: "outline" }),
                          "pointer-events-none opacity-50",
                        )}
                        aria-disabled="true"
                      >
                        Next
                      </span>
                    )}
                  </div>
                </nav>
              )}
            </>
          )}
        </JobFilters>
      </Panel>
    </>
  );
}
