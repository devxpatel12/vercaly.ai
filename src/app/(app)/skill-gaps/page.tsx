import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Lightbulb, Sparkles, Target } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { EmptyState } from "@/components/shared/empty-state";
import { GeneratePlanButton } from "@/components/features/skill-gaps/generate-plan-button";
import { RunMatchesButton } from "@/components/features/matches/run-matches-button";
import { GAP_PLAN_SKILLS } from "@/lib/constants";
import { skillGapQuerySchema } from "@/lib/validations/skill-gap";
import { requirePagePermission } from "@/server/lib/auth";
import { skillGapService } from "@/server/services/skill-gap-service";

export const metadata: Metadata = { title: "Skill gaps" };

export default async function SkillGapsPage({ searchParams }: PageProps<"/skill-gaps">) {
  const raw = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const { resumeId } = skillGapQuerySchema.safeParse(raw).data ?? {};
  const { user } = await requirePagePermission("skill-gaps:view");
  const report = await skillGapService.get(user._id, resumeId);
  const planByKey = new Map(report.plan?.items.map((i) => [i.skill.toLowerCase(), i]));

  return (
    <>
      <PageTopbar
        title="Skill gaps"
        subtitle="Skills your best-matching jobs ask for that your resume doesn't show yet"
      />
      <Panel className="space-y-6">
        {report.gaps.length === 0 ? (
          <EmptyState
            icon={Target}
            title={
              report.jobsConsidered === 0
                ? "No matches to analyze yet"
                : "No skill gaps found"
            }
            description={
              report.jobsConsidered === 0
                ? "Skill gaps come from your job matches. Run matching first, then come back."
                : "Your resume covers every skill your matched jobs list. Nice."
            }
            action={report.jobsConsidered === 0 ? <RunMatchesButton /> : undefined}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Based on {report.jobsConsidered} matched job
                {report.jobsConsidered === 1 ? "" : "s"}.
              </p>
              {report.resumeId && (
                <div className="flex items-center gap-3">
                  {report.plan && !report.plan.upToDate && (
                    <span className="text-sm text-muted-foreground">
                      Your gaps changed since this plan.
                    </span>
                  )}
                  <GeneratePlanButton
                    resumeId={report.resumeId}
                    label={
                      !report.plan
                        ? `Create learning plan (top ${Math.min(GAP_PLAN_SKILLS, report.gaps.length)})`
                        : report.plan.upToDate
                          ? "Plan is up to date"
                          : "Update learning plan"
                    }
                    variant={report.plan?.upToDate ? "outline" : "default"}
                  />
                </div>
              )}
            </div>

            <ul className="space-y-3">
              {report.gaps.map((g, idx) => {
                const plan = planByKey.get(g.skill.toLowerCase());
                return (
                  <li key={g.skill} className="rounded-2xl border bg-card p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-lg font-semibold tracking-tight">
                        <span className="mr-2 text-muted-foreground">{idx + 1}.</span>
                        {g.skill}
                      </h2>
                      <span className="text-sm text-muted-foreground">
                        Asked for by {g.jobCount} of {report.jobsConsidered} jobs
                      </span>
                    </div>
                    <div
                      role="meter"
                      aria-label={`${g.skill} appears in ${g.share}% of matched jobs`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={g.share}
                      className="mt-3 h-2 overflow-hidden rounded-full bg-secondary"
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(4, g.share)}%` }}
                      />
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">
                      e.g.{" "}
                      {g.exampleJobs.map((j, i) => (
                        <span key={j.id}>
                          {i > 0 && ", "}
                          <Link
                            href={`/jobs/${j.id}`}
                            className="font-medium text-foreground hover:text-primary"
                          >
                            {j.title}
                          </Link>{" "}
                          at {j.company}
                        </span>
                      ))}
                    </p>

                    {plan && (
                      <div className="mt-4 space-y-3 rounded-xl bg-brand-soft/50 p-4 text-sm">
                        <p className="leading-relaxed">{plan.whyItMatters}</p>
                        <ol className="list-decimal space-y-1 pl-5">
                          {plan.steps.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ol>
                        <p className="flex items-start gap-2">
                          <Lightbulb
                            className="mt-0.5 size-4 shrink-0 text-primary"
                            aria-hidden
                          />
                          <span>
                            <span className="font-medium">Project: </span>
                            {plan.projectIdea}
                          </span>
                        </p>
                        <p className="flex items-center gap-2 text-muted-foreground">
                          <Clock className="size-4" aria-hidden /> About{" "}
                          {plan.estimatedWeeks} week
                          {plan.estimatedWeeks === 1 ? "" : "s"} part-time
                        </p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {report.strengths.length > 0 && (
              <section aria-labelledby="strengths-h" className="space-y-2">
                <h2
                  id="strengths-h"
                  className="flex items-center gap-2 text-lg font-semibold"
                >
                  <Sparkles className="size-4 text-success" aria-hidden /> Your strongest
                  skills for these jobs
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {report.strengths.map((s) => (
                    <li
                      key={s.skill}
                      className="rounded-lg bg-success-soft px-2.5 py-1 text-sm font-medium text-success"
                    >
                      {s.skill} · {s.jobCount}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </Panel>
    </>
  );
}
