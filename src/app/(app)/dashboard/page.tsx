import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileText, Sparkles } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { CommandBar } from "@/components/features/dashboard/command-bar";
import { HeroBanner } from "@/components/features/dashboard/hero-banner";
import { DashboardInsights } from "@/components/features/dashboard/dashboard-insights";
import { SeekerStats } from "@/components/features/dashboard/seeker-stats";
import { JobMatchesTable } from "@/components/features/dashboard/job-matches-table";
import type { JobMatchRow } from "@/components/features/dashboard/job-match-row";
import { RunMatchesButton } from "@/components/features/matches/run-matches-button";
import { buttonVariants } from "@/components/ui/button";
import { timeAgoDays } from "@/lib/format";
import { RecruiterOverview } from "@/components/features/dashboard/recruiter-overview";
import { can, roleOf } from "@/lib/permissions";
import { listJobsQuerySchema } from "@/lib/validations/job";
import { requirePageUser } from "@/server/lib/auth";
import { dashboardService } from "@/server/services/dashboard-service";
import { jobService } from "@/server/services/job-service";
import { matchService } from "@/server/services/match-service";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { user } = await requirePageUser();
  if (!user.onboardingCompleted) redirect("/onboarding");
  const firstName = user.name?.split(" ")[0];

  // Recruiters have no resume or matches: they get an overview of their postings instead.
  if (can(roleOf(user), "jobs:post")) {
    const [postings, summary] = await Promise.all([
      jobService.list(user._id, listJobsQuerySchema.parse({ mine: "1", pageSize: "5" })),
      dashboardService.recruiter(user._id),
    ]);
    return (
      <>
        <PageTopbar firstName={firstName} subtitle="Manage your job openings." />
        <Panel>
          <RecruiterOverview postings={postings} summary={summary} />
        </Panel>
      </>
    );
  }

  const [matches, openJobs, summary] = await Promise.all([
    matchService.list(user._id, { saved: false, page: 1, pageSize: 50 }),
    jobService.countActive(),
    dashboardService.seeker(user),
  ]);

  const rows: JobMatchRow[] = matches.items.map((m) => ({
    id: m.id,
    jobId: m.job.id,
    title: m.job.title,
    company: m.job.company,
    type: m.job.type,
    salary: m.job.salary,
    score: m.score,
    postedDaysAgo: timeAgoDays(m.job.postedAt),
    isNew: m.status === "new",
    saved: m.status === "saved",
  }));

  return (
    <>
      <PageTopbar
        firstName={firstName}
        subtitle="Hope your day is off to a great start!"
      />
      <Panel>
        <CommandBar />
        <HeroBanner count={openJobs} />
        <SeekerStats summary={summary} />
        {rows.length > 0 ? (
          <>
            <JobMatchesTable rows={rows} />
            <p className="mt-4 text-right text-sm">
              <Link href="/matches" className="font-medium text-primary hover:underline">
                See matches with explanations →
              </Link>
            </p>
          </>
        ) : (
          <div className="mt-6">
            <EmptyState
              icon={Sparkles}
              title="Find the jobs that fit your resume"
              description="We rank open jobs by how well they match your resume and skills. Upload a resume, then run matching."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <RunMatchesButton />
                  <Link
                    href="/resumes"
                    className={buttonVariants({ variant: "outline" })}
                  >
                    <FileText aria-hidden /> My resumes
                  </Link>
                </div>
              }
            />
          </div>
        )}
        <DashboardInsights summary={summary} />
      </Panel>
    </>
  );
}
