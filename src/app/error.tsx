"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/shared/error-state";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error", error);
  }, [error]);
  return (
    <main className="mx-auto w-full max-w-xl p-8">
      <ErrorState onRetry={reset} reference={error.digest} />
    </main>
  );
}
