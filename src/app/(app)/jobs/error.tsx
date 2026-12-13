"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/shared/error-state";

export default function JobsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Jobs page error", error);
  }, [error]);
  return (
    <div className="max-w-xl">
      <ErrorState title="Couldn't load jobs" onRetry={reset} reference={error.digest} />
    </div>
  );
}
