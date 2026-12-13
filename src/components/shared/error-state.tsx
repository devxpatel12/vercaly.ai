"use client";

import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = {
  title?: string;
  message?: string;
  onRetry?: () => void;
  /** Server error reference (Next's digest) to quote to support. */
  reference?: string;
};

export function ErrorState({
  title = "Something went wrong",
  message = "Please try again. If the problem persists, contact support.",
  onRetry,
  reference,
}: Props) {
  return (
    <Alert variant="destructive">
      <AlertCircle aria-hidden />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {reference && <p className="mt-1 text-xs opacity-70">Reference: {reference}</p>}
        {onRetry && (
          <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
