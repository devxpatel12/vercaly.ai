"use client";

import { useSyncExternalStore } from "react";

function partOfDay(hour: number) {
  if (hour < 12) return "Good Morning";
  if (hour < 18) return "Good Afternoon";
  return "Good Evening";
}

const noopSubscribe = () => () => {};

/** Time-of-day greeting in the *user's* timezone; the server snapshot keeps SSR/hydration consistent. */
export function Greeting({ firstName }: { firstName?: string }) {
  const part = useSyncExternalStore(
    noopSubscribe,
    () => partOfDay(new Date().getHours()),
    () => "Welcome",
  );
  return (
    <h1 className="text-2xl font-semibold tracking-tight">
      Hi, {part}
      {firstName ? ` ${firstName}` : ""}
    </h1>
  );
}
