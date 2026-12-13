import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  /** Makes the whole card a link to where the number comes from. */
  href?: string;
  className?: string;
};

/** A single headline number with a caption. */
export function StatCard({ label, value, hint, href, className }: Props) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-3xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </>
  );
  const base = "block rounded-2xl border bg-card p-5 shadow-xs";
  return href ? (
    <Link
      href={href}
      className={cn(
        base,
        "transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={cn(base, className)}>{body}</div>
  );
}
