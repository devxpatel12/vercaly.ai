import type { Metadata } from "next";
import Link from "next/link";
import { Bookmark, FileText, Sparkles } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { MatchCard } from "@/components/features/matches/match-card";
import { RunMatchesButton } from "@/components/features/matches/run-matches-button";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { listMatchesQuerySchema } from "@/lib/validations/match";
import { requirePagePermission } from "@/server/lib/auth";
import { matchService } from "@/server/services/match-service";

export const metadata: Metadata = { title: "Matches" };

export default async function MatchesPage({ searchParams }: PageProps<"/matches">) {
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const query =
    listMatchesQuerySchema.safeParse(raw).data ?? listMatchesQuerySchema.parse({});
  const { user } = await requirePagePermission("matches:view");
  const list = await matchService.list(user._id, query);

  const href = (over: { saved?: boolean; page?: number }) => {
    const p = new URLSearchParams();
    if (over.saved ?? query.saved) p.set("saved", "1");
    if (query.resumeId) p.set("resumeId", query.resumeId);
    if (over.page && over.page > 1) p.set("page", String(over.page));
    const s = p.toString();
    return s ? `/matches?${s}` : "/matches";
  };
  const tab = (active: boolean) =>
    cn(
      "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
      active
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:bg-accent hover:text-foreground",
    );
  const disabledBtn = cn(
    buttonVariants({ variant: "outline" }),
    "pointer-events-none opacity-50",
  );

  return (
    <>
      <PageTopbar
        title={query.saved ? "Saved jobs" : "Matches"}
        subtitle="Jobs ranked by how well they fit your resume"
      />
      <Panel className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Match lists"
            className="flex gap-1 rounded-xl bg-secondary p-1"
          >
            <Link
              href={href({ saved: false })}
              className={tab(!query.saved)}
              aria-current={!query.saved ? "page" : undefined}
            >
              All matches
            </Link>
            <Link
              href={href({ saved: true })}
              className={tab(query.saved)}
              aria-current={query.saved ? "page" : undefined}
            >
              Saved{list.savedCount > 0 ? ` (${list.savedCount})` : ""}
            </Link>
          </nav>
          <RunMatchesButton
            resumeId={query.resumeId}
            label="Refresh matches"
            variant="outline"
          />
        </div>

        {list.items.length === 0 ? (
          query.saved ? (
            <EmptyState
              icon={Bookmark}
              title="No saved jobs yet"
              description="Save a match to keep it here."
            />
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No matches yet"
              description="We compare your resume with open jobs and rank the best fits. Upload a resume first if you haven't."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <RunMatchesButton resumeId={query.resumeId} />
                  <Link
                    href="/resumes"
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <FileText aria-hidden /> My resumes
                  </Link>
                </div>
              }
            />
          )
        ) : (
          <>
            <ul className="space-y-4">
              {list.items.map((m) => (
                <MatchCard key={m.id} match={m} />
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
                      href={href({ page: list.page - 1 })}
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Previous
                    </Link>
                  ) : (
                    <span className={disabledBtn} aria-disabled="true">
                      Previous
                    </span>
                  )}
                  {list.page < list.pageCount ? (
                    <Link
                      href={href({ page: list.page + 1 })}
                      className={buttonVariants({ variant: "outline" })}
                    >
                      Next
                    </Link>
                  ) : (
                    <span className={disabledBtn} aria-disabled="true">
                      Next
                    </span>
                  )}
                </div>
              </nav>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
