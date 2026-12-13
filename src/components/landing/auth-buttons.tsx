import Link from "next/link";
import { Suspense } from "react";
import { Show } from "@clerk/nextjs";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Signed-out: Sign in + Get started. Signed-in: a single Dashboard button. */
export function AuthButtons({
  className,
  size = "default",
}: {
  className?: string;
  size?: "default" | "lg";
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Suspense fallback={<div className="h-9 w-28" aria-hidden />}>
        <Show when="signed-out">
          <Link href="/sign-in" className={buttonVariants({ variant: "ghost", size })}>
            Sign in
          </Link>
          <Link href="/sign-up" className={buttonVariants({ size })}>
            Get started free
          </Link>
        </Show>
        <Show when="signed-in">
          <Link href="/dashboard" className={buttonVariants({ size })}>
            Go to dashboard
          </Link>
        </Show>
      </Suspense>
    </div>
  );
}

/** Single primary call-to-action used in the hero and final CTA. */
export function PrimaryCta({
  size = "lg",
  className,
}: {
  size?: "default" | "lg";
  className?: string;
}) {
  return (
    <Suspense fallback={<div className="h-10 w-44" aria-hidden />}>
      <Show when="signed-out">
        <Link href="/sign-up" className={cn(buttonVariants({ size }), className)}>
          Get started free
        </Link>
      </Show>
      <Show when="signed-in">
        <Link href="/dashboard" className={cn(buttonVariants({ size }), className)}>
          Go to dashboard
        </Link>
      </Show>
    </Suspense>
  );
}
