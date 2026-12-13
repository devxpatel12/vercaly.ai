import { cn } from "@/lib/utils";

export const scoreTone = (n: number) =>
  n >= 80
    ? "text-success"
    : n >= 60
      ? "text-primary"
      : n >= 40
        ? "text-amber-600"
        : "text-destructive";

export const scoreLabel = (n: number) =>
  n >= 80 ? "Excellent" : n >= 60 ? "Good" : n >= 40 ? "Needs work" : "Weak";

export function ScoreRing({ score, size = 132 }: { score: number; size?: number }) {
  const compact = size < 110; // too small for the "out of 100" caption
  const stroke = compact ? 8 : 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Resume score ${score} out of 100, ${scoreLabel(score)}`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          className={cn(
            "stroke-current transition-[stroke-dashoffset] duration-700",
            scoreTone(score),
          )}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn(
            "font-bold tabular-nums",
            compact ? "text-2xl" : "text-4xl",
            scoreTone(score),
          )}
        >
          {score}
        </span>
        {!compact && <span className="text-xs text-muted-foreground">out of 100</span>}
      </div>
    </div>
  );
}
