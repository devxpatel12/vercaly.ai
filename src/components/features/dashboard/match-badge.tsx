import { BadgeCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** ≥95: green verified pill. Otherwise a blue "NN% Match" pill. */
export function MatchBadge({ score, className }: { score: number; className?: string }) {
  if (score >= 95) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-success/30 bg-success-soft px-2.5 py-1 text-sm font-semibold text-success",
          className,
        )}
      >
        <BadgeCheck className="size-4 fill-success text-white" aria-hidden />
        {score}%
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-semibold text-primary",
        className,
      )}
    >
      {score}% Match
    </span>
  );
}
