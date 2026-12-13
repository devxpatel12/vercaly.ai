import {
  BriefcaseBusiness,
  FileSearch,
  Gauge,
  Lock,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import { ANALYSIS_QUOTA, RESUME_LIMIT } from "@/lib/constants";

type Feature = { icon: LucideIcon; title: string; body: string; soon?: boolean };

const FEATURES: Feature[] = [
  {
    icon: Gauge,
    title: "Resume score",
    body: "A 0–100 score across structure, content, impact, keywords, ATS-readiness and formatting, so you know exactly where you stand.",
  },
  {
    icon: FileSearch,
    title: "Actionable fixes",
    body: "Prioritized suggestions with rewritten example bullets, grounded in what your resume actually says. No generic advice.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Job discovery",
    body: "Search and filter roles by skills, location, work mode and salary, or post a role of your own.",
  },
  {
    icon: Sparkles,
    title: "AI job matching",
    body: "Roles ranked by how well your resume fits, with a short explanation of why.",
    soon: true,
  },
  {
    icon: Target,
    title: "Skill-gap analysis",
    body: "See which skills a target role asks for that your resume doesn't show yet, and what to learn first.",
    soon: true,
  },
  {
    icon: Lock,
    title: "Private by default",
    body: `Your files are stored privately and only you can open them. Keep up to ${RESUME_LIMIT.free} resumes on the free plan and delete your data any time.`,
  },
];

export function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {body && <p className="mt-4 text-lg text-muted-foreground">{body}</p>}
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
      <SectionHeading
        eyebrow="Features"
        title="Everything you need to level up your job search"
        body="From a first draft to a shortlist of roles worth applying to."
      />
      <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body, soon }) => (
          <li
            key={title}
            className="group rounded-2xl border bg-card p-6 shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-primary">
                <Icon className="size-5" aria-hidden />
              </span>
              {soon && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  Coming soon
                </span>
              )}
            </div>
            <h3 className="mt-5 text-lg font-semibold">{title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {body}
            </p>
          </li>
        ))}
      </ul>
      <p className="sr-only">
        Free plan includes {ANALYSIS_QUOTA.free} analyses per month.
      </p>
    </section>
  );
}
