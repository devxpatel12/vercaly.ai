"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function JobsError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-xl">
      <ErrorState title="Couldn't load jobs" onRetry={reset} />
    </div>
  );
}
