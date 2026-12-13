import { STRONG_MATCH_SCORE } from "@/lib/constants";
import type { SeekerSummaryDto } from "@/lib/types/dashboard";
import { StatCard } from "@/components/shared/stat-card";
import { cn } from "@/lib/utils";

/** The four headline numbers on a job seeker's dashboard. */
export function SeekerStats({ summary }: { summary: SeekerSummaryDto }) {
  const { resume, matches, topGaps } = summary;
  const gap = topGaps[0];

  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Resume score"
        href={resume ? `/analysis/${resume.id}` : "/resumes"}
        value={
          resume?.score != null ? (
            <>
              {resume.score}
              <span className="text-lg font-medium text-muted-foreground">/100</span>
            </>
          ) : (
            "—"
          )
        }
        hint={
          !resume ? (
            "Upload a resume to get a score"
          ) : resume.score == null ? (
            "Not analyzed yet"
          ) : resume.scoreDelta == null ? (
            "Latest analysis"
          ) : (
            <span
              className={cn(
                resume.scoreDelta > 0 && "text-success",
                resume.scoreDelta < 0 && "text-destructive",
              )}
            >
              {resume.scoreDelta === 0
                ? "No change since last analysis"
                : `${resume.scoreDelta > 0 ? "▲" : "▼"} ${Math.abs(resume.scoreDelta)} since last analysis`}
            </span>
          )
        }
      />
      <StatCard
        label="Strong matches"
        href="/matches"
        value={matches.strong}
        hint={
          matches.total === 0
            ? "Run matching to find jobs"
            : `of ${matches.total} · score ${STRONG_MATCH_SCORE}%+${matches.top != null ? ` · best ${matches.top}%` : ""}`
        }
      />
      <StatCard
        label="Saved jobs"
        href="/matches?saved=1"
        value={matches.saved}
        hint={
          matches.new > 0
            ? `${matches.new} new match${matches.new === 1 ? "" : "es"} to review`
            : "Nothing new to review"
        }
      />
      <StatCard
        label="Top skill gap"
        href="/skill-gaps"
        value={<span className="text-2xl">{gap ? gap.skill : "—"}</span>}
        hint={
          gap
            ? `Asked for by ${gap.jobCount} of your matched job${gap.jobCount === 1 ? "" : "s"}`
            : "No gaps found yet"
        }
      />
    </div>
  );
}
