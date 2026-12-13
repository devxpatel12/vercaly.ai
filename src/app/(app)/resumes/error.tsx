"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function ResumesError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="max-w-xl">
      <ErrorState title="Couldn't load your resumes" onRetry={reset} />
    </div>
  );
}
