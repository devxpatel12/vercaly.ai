import { Sparkles } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";

export function HeroBanner({ count }: { count: number }) {
  return (
    <div className="relative mt-4 overflow-hidden rounded-2xl bg-primary px-6 py-6 text-primary-foreground md:px-8">
      <LogoMark
        accent={false}
        className="pointer-events-none absolute -right-6 -top-10 size-72 text-white/10"
      />
      <span className="relative inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wide">
        AI job matching <Sparkles className="size-3.5" aria-hidden />
      </span>
      <h2 className="relative mt-10 text-2xl font-semibold tracking-tight md:text-[28px]">
        Top opportunities found based on your profile.
      </h2>
      <p className="relative mt-2 text-base text-white/80">
        Vercaly compares your resume with {count} open job{count === 1 ? "" : "s"} and
        ranks the best fits.
      </p>
    </div>
  );
}
