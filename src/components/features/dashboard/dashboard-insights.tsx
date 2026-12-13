import Link from "next/link";
import { BookmarkCheck, FileText, Gauge } from "lucide-react";
import type { ActivityItem, SeekerSummaryDto, UsageMeter } from "@/lib/types/dashboard";
import { timeAgo } from "@/lib/format";
import { EmptyState } from "@/components/shared/empty-state";

const ICONS = {
  resume_uploaded: FileText,
  resume_analyzed: Gauge,
  job_saved: BookmarkCheck,
} as const;

/** Recent activity and this month's AI usage, side by side. */
export function DashboardInsights({ summary }: { summary: SeekerSummaryDto }) {
  const { activity, usage } = summary;
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-3">
      <section
        aria-labelledby="recent-activity"
        className="rounded-2xl border bg-card p-5 shadow-xs lg:col-span-2"
      >
        <h2 id="recent-activity" className="text-lg font-semibold tracking-tight">
          Recent activity
        </h2>
        {activity.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="No activity yet"
              description="Uploads, analyses and saved jobs show up here."
            />
          </div>
        ) : (
          <ul className="mt-3 divide-y">
            {activity.map((a) => (
              <ActivityRow key={a.id} item={a} />
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="monthly-usage"
        className="rounded-2xl border bg-card p-5 shadow-xs"
      >
        <h2 id="monthly-usage" className="text-lg font-semibold tracking-tight">
          This month
        </h2>
        <div className="mt-4 space-y-4">
          <Meter label="Resume analyses" meter={usage.analyses} />
          <Meter label="Match runs" meter={usage.matchRuns} />
          <Meter label="Learning plans" meter={usage.learningPlans} />
        </div>
      </section>
    </div>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const Icon = ICONS[item.kind];
  return (
    <li>
      <Link
        href={item.href}
        className="flex items-center gap-3 py-3 text-sm hover:text-primary"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{item.title}</span>
          {item.detail && (
            <span className="block truncate text-muted-foreground">{item.detail}</span>
          )}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(item.at)}</span>
      </Link>
    </li>
  );
}

function Meter({ label, meter }: { label: string; meter: UsageMeter }) {
  const pct = meter.limit > 0 ? Math.min(100, (meter.used / meter.limit) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="text-muted-foreground">
          {meter.used} / {meter.limit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={meter.limit}
        aria-valuenow={Math.min(meter.used, meter.limit)}
        className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
      >
        <div
          className={pct >= 100 ? "h-full bg-destructive" : "h-full bg-primary"}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
