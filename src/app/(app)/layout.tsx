import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { roleOf } from "@/lib/permissions";
import { requirePageUser } from "@/server/lib/auth";

/** Placeholder while the user (and therefore the role-specific menu) loads. */
function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-background" role="status" aria-label="Loading">
      <aside className="hidden w-[272px] shrink-0 space-y-4 border-r bg-sidebar p-4 md:block">
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-px w-full" />
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </aside>
      <div className="flex-1 p-5">
        <PageSkeleton />
      </div>
    </div>
  );
}

/** Reads the signed-in user so the shell can show only what their role may use. */
async function RoleShell({ children }: { children: React.ReactNode }) {
  const { user } = await requirePageUser();
  return (
    <AppShell role={roleOf(user)} plan={user.plan === "pro" ? "pro" : "free"}>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </AppShell>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <RoleShell>{children}</RoleShell>
    </Suspense>
  );
}
