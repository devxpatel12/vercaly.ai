"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-xl p-8">
      <ErrorState onRetry={reset} />
    </main>
  );
}
