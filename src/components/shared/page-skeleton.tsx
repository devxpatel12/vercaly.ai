import { Skeleton } from "@/components/ui/skeleton";

/** Fallback shown while an app page loads (initial load and sibling navigations). Deterministic: no dates/random. */
export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-[70vh] w-full rounded-2xl" />
    </div>
  );
}
