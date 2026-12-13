import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { Bell, Info } from "lucide-react";
import { Greeting } from "./greeting";

function IconButton({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      className="flex size-10 items-center justify-center rounded-xl border bg-card text-muted-foreground shadow-xs transition-colors hover:text-foreground"
    >
      {children}
    </button>
  );
}

type Props =
  | { firstName?: string; title?: undefined; subtitle?: string }
  | { title: string; subtitle?: string; firstName?: undefined };

/** Header row above the page panel: greeting or page title on the left, user cluster on the right. */
export function PageTopbar({ firstName, title, subtitle }: Props) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
      <div>
        {title ? (
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        ) : (
          <Greeting firstName={firstName} />
        )}
        {subtitle && (
          <p className="mt-0.5 text-[15px] text-muted-foreground">{subtitle}</p>
        )}
      </div>
      <div className="flex items-center gap-3">
        <IconButton label="Notifications">
          <Bell className="size-[18px]" aria-hidden />
        </IconButton>
        <IconButton label="Help">
          <Info className="size-[18px]" aria-hidden />
        </IconButton>
        <span className="mx-1 hidden h-8 w-px bg-border sm:block" aria-hidden />
        <Suspense>
          <UserButton showName />
        </Suspense>
      </div>
    </div>
  );
}
