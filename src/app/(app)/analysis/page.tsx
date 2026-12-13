import type { Metadata } from "next";
import Link from "next/link";
import { ScanSearch } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { ResumeAnalysisCard } from "@/components/features/analysis/resume-analysis-card";
import { buttonVariants } from "@/components/ui/button";
import { requirePagePermission } from "@/server/lib/auth";
import { analysisService } from "@/server/services/analysis-service";
import { usageThisMonth } from "@/server/services/dashboard-service";
import { resumeService } from "@/server/services/resume-service";

export const metadata: Metadata = { title: "AI Analysis" };

export default async function AnalysisPage() {
  const { user } = await requirePagePermission("analysis:run");
  const [resumes, latest] = await Promise.all([
    resumeService.list(user._id),
    analysisService.latestForUser(user._id),
  ]);
  const { analyses } = usageThisMonth(user);
  const left = Math.max(0, analyses.limit - analyses.used);

  return (
    <>
      <PageTopbar
        title="AI Analysis"
        subtitle="Get a score and a concrete improvement plan for each resume."
      />
      <Panel className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-accent/40 px-4 py-3 text-sm">
          <span>
            <strong>{left}</strong> of {analyses.limit} analyses left this month
          </span>
          {user.plan !== "pro" && left <= 1 && (
            <Link href="/upgrade" className="font-medium text-primary hover:underline">
              Upgrade to Pro for more →
            </Link>
          )}
        </div>

        {resumes.length === 0 ? (
          <EmptyState
            icon={ScanSearch}
            title="Upload a resume to analyze"
            description="We score it for structure, content, impact, keywords and ATS-readiness, then tell you exactly what to fix."
            action={
              <Link href="/resumes" className={buttonVariants()}>
                Upload a resume
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {resumes.map((r) => (
              <ResumeAnalysisCard key={r.id} resume={r} initial={latest[r.id] ?? null} />
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
