"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ChevronRight,
  ChevronsUpDown,
  Filter,
  LayoutGrid,
  List,
  MoreHorizontal,
  SearchX,
} from "lucide-react";
import { useMatchStatus } from "@/components/features/matches/use-match-status";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/shared/empty-state";
import { JOB_TYPES, type JobType } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { JobMatchRow } from "./job-match-row";
import { MatchBadge } from "./match-badge";

type SortKey = "title" | "company" | "type" | "salary" | "score" | "posted";
type Sort = { key: SortKey; dir: "asc" | "desc" };

const PAGE_SIZE = 10;
const TYPE_LABEL: Record<JobType, string> = {
  "full-time": "Full-time",
  "part-time": "Part-time",
  internship: "Internship",
  contract: "Contract",
};

const COLUMNS: Array<{ key: SortKey; label: string; className?: string }> = [
  { key: "title", label: "Job Name", className: "min-w-[220px]" },
  { key: "company", label: "Company" },
  { key: "type", label: "Work Type" },
  { key: "salary", label: "Salary" },
  { key: "score", label: "Match" },
  { key: "posted", label: "Time" },
];

function compare(a: JobMatchRow, b: JobMatchRow, key: SortKey) {
  switch (key) {
    case "title":
      return a.title.localeCompare(b.title);
    case "company":
      return a.company.localeCompare(b.company);
    case "type":
      return a.type.localeCompare(b.type);
    case "salary":
      return (a.salary?.max ?? 0) - (b.salary?.max ?? 0);
    case "score":
      return a.score - b.score;
    case "posted":
      return a.postedDaysAgo - b.postedDaysAgo;
  }
}

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 0,
  }).format(n);

const salary = (r: JobMatchRow) =>
  r.salary
    ? `${money(r.salary.min, r.salary.currency)} – ${money(r.salary.max, r.salary.currency)}`
    : "Not listed";
const posted = (d: number) => `Posted ${d} day${d === 1 ? "" : "s"} ago`;

type Props = { rows: JobMatchRow[]; isSample?: boolean };

export function JobMatchesTable({ rows, isSample }: Props) {
  const [sort, setSort] = useState<Sort>({ key: "score", dir: "desc" });
  const [view, setView] = useState<"list" | "grid">("list");
  const [types, setTypes] = useState<JobType[]>([]);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const setStatus = useMatchStatus();

  const filtered = useMemo(() => {
    const list = types.length ? rows.filter((r) => types.includes(r.type)) : rows;
    return [...list].sort((a, b) => {
      const c = compare(a, b, sort.key);
      return sort.dir === "asc" ? c : -c;
    });
  }, [rows, types, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const allSelected = visible.length > 0 && visible.every((r) => selected.has(r.id));

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "score" ? "desc" : "asc" },
    );
  }
  function toggleRow(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAll() {
    setSelected((s) => {
      const next = new Set(s);
      if (allSelected) visible.forEach((r) => next.delete(r.id));
      else visible.forEach((r) => next.add(r.id));
      return next;
    });
  }

  const toolbarBtn =
    "h-11 gap-2 rounded-xl border bg-card px-4 text-[15px] font-medium text-foreground shadow-xs hover:bg-accent";

  return (
    <section className="mt-6" aria-labelledby="matches-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id="matches-heading" className="text-2xl font-semibold tracking-tight">
            Highest Matches
          </h2>
          {isSample && (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
              Sample data
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="ghost"
            className={toolbarBtn}
            onClick={() => {
              setSort((s) => ({
                key: "score",
                dir: s.key === "score" && s.dir === "desc" ? "asc" : "desc",
              }));
              setPage(1);
            }}
          >
            <ArrowUpDown className="size-4" aria-hidden /> Sort by Score
          </Button>
          <Button
            variant="ghost"
            className={toolbarBtn}
            onClick={() => setView((v) => (v === "list" ? "grid" : "list"))}
          >
            {view === "list" ? (
              <LayoutGrid className="size-4" aria-hidden />
            ) : (
              <List className="size-4" aria-hidden />
            )}
            {view === "list" ? "View Grid" : "View List"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={<Button variant="ghost" className={toolbarBtn} />}
            >
              <Filter className="size-4" aria-hidden /> Filter
              {types.length > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">
                  {types.length}
                </span>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              {JOB_TYPES.map((t) => (
                <DropdownMenuCheckboxItem
                  key={t}
                  checked={types.includes(t)}
                  onCheckedChange={(on) => {
                    setTypes((cur) => (on ? [...cur, t] : cur.filter((x) => x !== t)));
                    setPage(1);
                  }}
                >
                  {TYPE_LABEL[t]}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={SearchX}
            title="No matches for these filters"
            description="Try removing a work-type filter."
            action={
              <Button variant="outline" onClick={() => setTypes([])}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : view === "list" ? (
        <div className="mt-5 overflow-hidden rounded-2xl border">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="bg-accent text-muted-foreground">
                  <th scope="col" className="w-12 py-4 pl-5">
                    <input
                      type="checkbox"
                      aria-label="Select all on this page"
                      checked={allSelected}
                      onChange={toggleAll}
                      className="block size-4 rounded accent-primary"
                    />
                  </th>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      scope="col"
                      aria-sort={
                        sort.key === c.key
                          ? sort.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className={cn("py-4 pr-4 font-medium", c.className)}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className="inline-flex items-center gap-2 hover:text-foreground"
                      >
                        {c.label}
                        <ChevronsUpDown
                          className={cn("size-3.5", sort.key === c.key && "text-primary")}
                          aria-hidden
                        />
                      </button>
                    </th>
                  ))}
                  <th className="w-16" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr
                    key={r.id}
                    className="group border-t transition-colors hover:bg-accent/60 data-[selected=true]:bg-accent/60"
                    data-selected={selected.has(r.id)}
                  >
                    <td className="py-4 pl-5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${r.title} at ${r.company}`}
                        checked={selected.has(r.id)}
                        onChange={() => toggleRow(r.id)}
                        className="block size-4 rounded accent-primary"
                      />
                    </td>
                    <td className="py-4 pr-4">
                      <div className="flex items-center gap-3">
                        <span className="font-medium">{r.title}</span>
                        {r.isNew && (
                          <span
                            className="size-2 rounded-full bg-destructive"
                            title="New"
                            aria-label="New match"
                          />
                        )}
                        <Link
                          href={`/jobs/${r.jobId}`}
                          aria-label={`Open ${r.title}`}
                          className="ml-auto flex size-9 items-center justify-center rounded-lg border bg-card opacity-0 shadow-xs transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
                        >
                          <ChevronRight className="size-4" aria-hidden />
                        </Link>
                      </div>
                    </td>
                    <td className="py-4 pr-4">{r.company}</td>
                    <td className="py-4 pr-4">
                      <span className="whitespace-nowrap rounded-lg bg-secondary px-2.5 py-1 text-sm font-medium group-hover:bg-card group-hover:text-primary">
                        {TYPE_LABEL[r.type]}
                      </span>
                    </td>
                    <td className="py-4 pr-4">
                      <span className="whitespace-nowrap rounded-lg bg-secondary px-2.5 py-1 text-sm font-medium group-hover:bg-card group-hover:text-primary">
                        {salary(r)}
                      </span>
                    </td>
                    <td className="py-4 pr-4">
                      <MatchBadge score={r.score} />
                    </td>
                    <td className="whitespace-nowrap py-4 pr-4 italic text-muted-foreground">
                      {posted(r.postedDaysAgo)}
                    </td>
                    <td className="py-4 pr-5">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Actions for ${r.title}`}
                          className="flex size-9 items-center justify-center rounded-lg border bg-card shadow-xs hover:bg-accent"
                        >
                          <MoreHorizontal className="size-4" aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() =>
                              setStatus(
                                r.id,
                                r.saved ? "new" : "saved",
                                r.saved ? "Removed from saved." : "Saved.",
                              )
                            }
                          >
                            {r.saved ? "Unsave job" : "Save job"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              setStatus(r.id, "dismissed", "Hidden from your matches.")
                            }
                          >
                            Not interested
                          </DropdownMenuItem>
                          <DropdownMenuItem render={<Link href="/skill-gaps" />}>
                            View skill gaps
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination current={current} pageCount={pageCount} onPage={setPage} />
        </div>
      ) : (
        <div className="mt-5">
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((r) => (
              <li key={r.id} className="rounded-2xl border bg-card p-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-semibold">
                      <Link href={`/jobs/${r.jobId}`} className="hover:text-primary">
                        {r.title}
                      </Link>
                      {r.isNew && (
                        <span
                          className="size-2 rounded-full bg-destructive"
                          aria-label="New match"
                        />
                      )}
                    </p>
                    <p className="text-sm text-muted-foreground">{r.company}</p>
                  </div>
                  <MatchBadge score={r.score} />
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-sm font-medium">
                  <span className="rounded-lg bg-secondary px-2.5 py-1">
                    {TYPE_LABEL[r.type]}
                  </span>
                  <span className="rounded-lg bg-secondary px-2.5 py-1">{salary(r)}</span>
                </div>
                <p className="mt-3 text-sm italic text-muted-foreground">
                  {posted(r.postedDaysAgo)}
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-4 overflow-hidden rounded-2xl border">
            <Pagination current={current} pageCount={pageCount} onPage={setPage} first />
          </div>
        </div>
      )}
    </section>
  );
}

function Pagination({
  current,
  pageCount,
  onPage,
  first,
}: {
  current: number;
  pageCount: number;
  onPage: (p: number) => void;
  first?: boolean;
}) {
  return (
    <div
      className={cn("flex items-center justify-between px-5 py-4", !first && "border-t")}
    >
      <p className="text-[15px] font-medium">
        Page {current} of {pageCount}
      </p>
      <div className="flex gap-3">
        <Button
          variant="outline"
          disabled={current <= 1}
          onClick={() => onPage(current - 1)}
          className="h-10 rounded-xl px-5"
        >
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={current >= pageCount}
          onClick={() => onPage(current + 1)}
          className="h-10 rounded-xl px-5"
        >
          Next
        </Button>
      </div>
    </div>
  );
}
