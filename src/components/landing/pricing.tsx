import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { PRO_PRICING, formatInr } from "@/lib/billing";
import { ANALYSIS_QUOTA, RESUME_LIMIT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { SectionHeading } from "./features";

const PLANS = [
  {
    name: "Free",
    price: "₹0",
    suffix: " / month",
    note: "Everything you need to get started",
    features: [
      `${ANALYSIS_QUOTA.free} AI resume analyses per month`,
      `Store up to ${RESUME_LIMIT.free} resumes`,
      "Browse, search and post jobs",
      "PDF and DOCX support",
    ],
    cta: { label: "Get started free", href: "/sign-up" },
    highlight: true,
  },
  {
    name: "Pro",
    price: formatInr(PRO_PRICING.monthly.amount),
    suffix: " / month",
    note: "For serious job hunts. One-time payment, no auto-renewal.",
    features: [
      `${ANALYSIS_QUOTA.pro} AI resume analyses per month`,
      `Store up to ${RESUME_LIMIT.pro} resumes`,
      "AI job matching and skill-gap reports",
      "Everything in Free",
    ],
    cta: { label: "Upgrade to Pro", href: "/upgrade" },
    highlight: false,
  },
] as const;

export function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
      <SectionHeading eyebrow="Pricing" title="Start free. Upgrade when you need more." />
      <div className="mx-auto mt-14 grid max-w-3xl gap-6 md:grid-cols-2">
        {PLANS.map((p) => (
          <div
            key={p.name}
            className={cn(
              "flex flex-col rounded-2xl border bg-card p-7 shadow-xs",
              p.highlight &&
                "border-primary shadow-xl shadow-primary/10 ring-1 ring-primary",
            )}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">{p.name}</h3>
              {p.highlight && (
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                  Available now
                </span>
              )}
            </div>
            <p className="mt-4 text-4xl font-bold tracking-tight">
              {p.price}
              <span className="text-base font-medium text-muted-foreground">
                {p.suffix}
              </span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{p.note}</p>
            <ul className="mt-6 flex-1 space-y-3">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2.5 text-[15px]">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{" "}
                  {f}
                </li>
              ))}
            </ul>
            <Link
              href={p.cta.href}
              className={cn(buttonVariants({ size: "lg" }), "mt-8")}
            >
              {p.cta.label}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
