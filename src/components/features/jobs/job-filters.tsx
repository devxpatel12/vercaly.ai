import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  JOB_TYPES,
  JOB_TYPE_LABELS,
  WORK_MODES,
  WORK_MODE_LABELS,
} from "@/lib/constants";
import type { ListJobsQuery } from "@/lib/validations/job";

const field =
  "h-10 rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";

/** Plain GET form: filters live in the URL, so results are shareable and work without client JS. */
export function JobFilters({ query }: { query: ListJobsQuery }) {
  return (
    <form
      method="get"
      action="/jobs"
      className="space-y-3"
      role="search"
      aria-label="Filter jobs"
    >
      {query.mine && <input type="hidden" name="mine" value="1" />}
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-[2]">
          <Search
            className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
            aria-hidden
          />
          <input
            name="q"
            defaultValue={query.q}
            placeholder="Search title, company or skill"
            aria-label="Search jobs"
            className={`${field} w-full pl-9`}
          />
        </div>
        <input
          name="location"
          defaultValue={query.location}
          placeholder="Location"
          aria-label="Location"
          className={`${field} min-w-[150px] flex-1`}
        />
        <input
          name="skills"
          defaultValue={query.skills.join(", ")}
          placeholder="Skills (comma-separated)"
          aria-label="Skills"
          className={`${field} min-w-[170px] flex-1`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          name="type"
          defaultValue={query.type ?? ""}
          aria-label="Job type"
          className={field}
        >
          <option value="">All job types</option>
          {JOB_TYPES.map((t) => (
            <option key={t} value={t}>
              {JOB_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
        <select
          name="workMode"
          defaultValue={query.workMode ?? ""}
          aria-label="Work mode"
          className={field}
        >
          <option value="">Any work mode</option>
          {WORK_MODES.map((m) => (
            <option key={m} value={m}>
              {WORK_MODE_LABELS[m]}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={query.sort} aria-label="Sort" className={field}>
          <option value="newest">{query.q ? "Most relevant" : "Newest"}</option>
          <option value="salary">Highest salary</option>
        </select>
        <Button type="submit">Apply filters</Button>
        <Link
          href={query.mine ? "/jobs?mine=1" : "/jobs"}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Reset
        </Link>
      </div>
    </form>
  );
}
