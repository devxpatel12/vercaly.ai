"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  JOB_TYPES,
  JOB_TYPE_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { ListJobsQuery } from "@/lib/validations/job";
import { OptionCombobox } from "@/components/shared/option-combobox";

const field =
  "h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

type Values = {
  q: string;
  location: string;
  skills: string;
  type: string;
  workMode: string;
  sort: string;
};

function toHref(v: Values, mine: boolean) {
  const p = new URLSearchParams();
  if (mine) p.set("mine", "1");
  if (v.q.trim()) p.set("q", v.q.trim());
  if (v.location.trim()) p.set("location", v.location.trim());
  if (v.skills.trim()) p.set("skills", v.skills.trim());
  if (v.type) p.set("type", v.type);
  if (v.workMode) p.set("workMode", v.workMode);
  if (v.sort && v.sort !== "newest") p.set("sort", v.sort);
  const s = p.toString();
  return s ? `/jobs?${s}` : "/jobs";
}

/**
 * Filters live in the URL (shareable, back/forward work). Applying is a soft navigation:
 * only the job list re-renders, the rest of the page stays put. Without JS the form
 * still works as a normal GET form.
 */
export function JobFilters({
  query,
  children,
}: {
  query: ListJobsQuery;
  /** The server-rendered results; dimmed while a new filter loads. */
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<Values>({
    q: query.q ?? "",
    location: query.location ?? "",
    skills: query.skills.join(", "),
    type: query.type ?? "",
    workMode: query.workMode ?? "",
    sort: query.sort,
  });

  function apply(next: Values) {
    startTransition(() => router.push(toHref(next, query.mine), { scroll: false }));
  }
  function change<K extends keyof Values>(key: K, value: Values[K], instant: boolean) {
    const next = { ...values, [key]: value };
    setValues(next);
    if (instant) apply(next);
  }

  const resetHref = query.mine ? "/jobs?mine=1" : "/jobs";
  const text = (key: "q" | "location" | "skills") => ({
    name: key,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      change(key, e.target.value, false),
  });

  return (
    <>
      <form
        method="get"
        action="/jobs"
        className="space-y-3"
        role="search"
        aria-label="Filter jobs"
        onSubmit={(e) => {
          e.preventDefault();
          apply(values);
        }}
      >
        {query.mine && <input type="hidden" name="mine" value="1" />}
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[220px] flex-[2]">
            <Search
              className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <input
              {...text("q")}
              placeholder="Search title, company or skill"
              aria-label="Search jobs"
              className={`${field} w-full pl-9`}
            />
          </div>
          <input
            {...text("location")}
            placeholder="Location"
            aria-label="Location"
            className={`${field} min-w-[150px] flex-1`}
          />
          <input
            {...text("skills")}
            placeholder="Skills (comma-separated)"
            aria-label="Skills"
            className={`${field} min-w-[170px] flex-1`}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OptionCombobox
            name="type"
            ariaLabel="Job type"
            value={values.type}
            className="w-48"
            onValueChange={(v) => change("type", v, true)}
            options={[
              { value: "", label: "All job types" },
              ...JOB_TYPES.map((t) => ({ value: t, label: JOB_TYPE_LABELS[t] })),
            ]}
          />
          <OptionCombobox
            name="workMode"
            ariaLabel="Work mode"
            value={values.workMode}
            className="w-48"
            onValueChange={(v) => change("workMode", v, true)}
            options={[
              { value: "", label: "Any work mode" },
              ...WORK_MODES.map((m) => ({ value: m, label: WORK_MODE_LABELS[m] })),
            ]}
          />
          <OptionCombobox
            name="sort"
            ariaLabel="Sort"
            value={values.sort}
            className="w-48"
            onValueChange={(v) => change("sort", v, true)}
            options={[
              { value: "newest", label: values.q.trim() ? "Most relevant" : "Newest" },
              { value: "salary", label: "Highest salary" },
            ]}
          />
          <Button type="submit" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden />}
            Apply filters
          </Button>
          <Link
            href={resetHref}
            onClick={() =>
              setValues({
                q: "",
                location: "",
                skills: "",
                type: "",
                workMode: "",
                sort: "newest",
              })
            }
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            Reset
          </Link>
        </div>
      </form>

      <div
        aria-busy={pending}
        className={cn("transition-opacity", pending && "pointer-events-none opacity-50")}
      >
        {children}
      </div>
    </>
  );
}
