import Link from "next/link";
import { Sparkles } from "lucide-react";

export function CommandBar() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border bg-card px-4 text-[15px] text-muted-foreground shadow-xs sm:max-w-[420px]">
        <Sparkles className="size-[18px] shrink-0" aria-hidden />
        <span className="truncate">Matching engine ready…</span>
      </div>
      <Link
        href="/resumes"
        className="inline-flex h-12 items-center rounded-xl bg-navy px-6 text-[15px] font-medium text-white shadow-xs transition-opacity hover:opacity-90"
      >
        Upload Resume
      </Link>
    </div>
  );
}
