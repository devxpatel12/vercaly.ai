import type { Metadata } from "next";
import { Check } from "lucide-react";
import { PageTopbar } from "@/components/layout/page-topbar";
import { Panel } from "@/components/shared/panel";
import { UpgradePanel } from "@/components/features/billing/upgrade-panel";
import { formatDate } from "@/lib/format";
import {
  ANALYSIS_QUOTA,
  LEARNING_PLAN_QUOTA,
  MATCH_QUOTA,
  RESUME_LIMIT,
} from "@/lib/constants";
import { requirePagePermission } from "@/server/lib/auth";
import { billingService } from "@/server/services/billing-service";

export const metadata: Metadata = { title: "Upgrade to Pro" };

const FREE_FEATURES = [
  `Store up to ${RESUME_LIMIT.free} resumes`,
  `${ANALYSIS_QUOTA.free} AI resume analyses per month`,
  `${MATCH_QUOTA.free} job-matching runs per month`,
  `${LEARNING_PLAN_QUOTA.free} learning plans per month`,
];
const PRO_FEATURES = [
  `Store up to ${RESUME_LIMIT.pro} resumes`,
  `${ANALYSIS_QUOTA.pro} AI resume analyses per month`,
  `${MATCH_QUOTA.pro} job-matching runs per month`,
  `${LEARNING_PLAN_QUOTA.pro} learning plans per month`,
];

export default async function UpgradePage() {
  const { user } = await requirePagePermission("resumes:manage");
  const sub = await billingService.subscription(user._id);
  const isPro = sub.plan === "pro";

  return (
    <>
      <PageTopbar
        title="Plans"
        subtitle={
          isPro && sub.planExpiresAt
            ? `You're on Pro until ${formatDate(sub.planExpiresAt)}`
            : "Upgrade for higher limits"
        }
      />
      <Panel>
        <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
          <div className="flex flex-col rounded-2xl border bg-card p-7 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Free</h2>
              {!isPro && (
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                  Current plan
                </span>
              )}
            </div>
            <p className="mt-4 text-4xl font-bold tracking-tight">₹0</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Everything to get started
            </p>
            <ul className="mt-6 space-y-3">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex gap-2.5 text-[15px]">
                  <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{" "}
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <UpgradePanel
            features={PRO_FEATURES}
            isPro={isPro}
            expiresAt={sub.planExpiresAt}
            prefill={{ name: user.name ?? undefined, email: user.email || undefined }}
          />
        </div>
        <p className="mx-auto mt-6 max-w-3xl text-center text-xs text-muted-foreground">
          When Pro ends you go back to Free. Your resumes are kept, but you can&apos;t
          upload more while you&apos;re over the Free limit.
        </p>
      </Panel>
    </>
  );
}
