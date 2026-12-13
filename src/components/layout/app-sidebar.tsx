"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { SignOutButton } from "@clerk/nextjs";
import { toast } from "sonner";
import {
  Bookmark,
  BriefcaseBusiness,
  CircleDollarSign,
  FileText,
  Home,
  LogOut,
  Minus,
  PanelLeft,
  Plus,
  ScanSearch,
  Search,
  Settings,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo, LogoMark } from "./logo";

type NavItem = {
  label: string;
  icon: LucideIcon;
  href?: string;
  /** Route not built yet: rendered disabled. */
  soon?: boolean;
  children?: NavItem[];
};

const GENERAL: NavItem[] = [
  {
    label: "Dashboard",
    icon: Home,
    children: [
      { label: "Job Feed", icon: BriefcaseBusiness, href: "/dashboard" },
      { label: "Browse Jobs", icon: Search, href: "/jobs" },
      { label: "My Matches", icon: Sparkles, href: "/matches" },
      { label: "Saved Jobs", icon: Bookmark, href: "/matches?saved=1" },
      { label: "Skill Gaps", icon: Target, href: "/skill-gaps" },
    ],
  },
  {
    label: "Resumes",
    icon: FileText,
    children: [
      { label: "My Resumes", icon: FileText, href: "/resumes" },
      { label: "AI Analysis", icon: ScanSearch, href: "/resumes" },
    ],
  },
];

const SUPPORT: NavItem[] = [
  { label: "Pricing Plan", icon: CircleDollarSign, soon: true },
  { label: "Settings", icon: Settings, href: "/settings" },
];

type Props = {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigate: () => void;
};

export function AppSidebar({ collapsed, onToggleCollapsed, onNavigate }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState<Record<string, boolean>>({ Dashboard: true });

  const isActive = (href?: string) =>
    !!href && (pathname === href || pathname.startsWith(`${href}/`));

  function row(item: NavItem, nested = false) {
    const Icon = item.icon;
    const base = cn(
      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors",
      nested && "py-2 pl-4",
      collapsed && "justify-center px-0",
    );

    if (item.children) {
      const expanded = !!open[item.label] && !collapsed;
      return (
        <li key={item.label}>
          <button
            type="button"
            title={collapsed ? item.label : undefined}
            aria-expanded={expanded}
            onClick={() => {
              if (collapsed) onToggleCollapsed();
              setOpen((o) => ({ ...o, [item.label]: !o[item.label] }));
            }}
            className={cn(base, "text-foreground hover:bg-accent")}
          >
            <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            {!collapsed && (
              <>
                <span className="flex-1 text-left">{item.label}</span>
                {expanded ? (
                  <Minus className="size-4 text-muted-foreground" aria-hidden />
                ) : (
                  <Plus className="size-4 text-muted-foreground" aria-hidden />
                )}
              </>
            )}
          </button>
          {expanded && (
            <ul className="mt-1 space-y-1 pl-3">
              {item.children!.map((c) => row(c, true))}
            </ul>
          )}
        </li>
      );
    }

    const content = (
      <>
        <Icon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        {!collapsed && <span className="flex-1 truncate text-left">{item.label}</span>}
        {!collapsed && item.soon && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Soon
          </span>
        )}
      </>
    );

    if (item.soon || !item.href) {
      return (
        <li key={item.label}>
          <span
            aria-disabled="true"
            title={collapsed ? `${item.label} (coming soon)` : undefined}
            className={cn(base, "cursor-not-allowed text-foreground/50")}
          >
            {content}
          </span>
        </li>
      );
    }

    const active = isActive(item.href);
    return (
      <li key={item.label}>
        <Link
          href={item.href}
          onClick={onNavigate}
          title={collapsed ? item.label : undefined}
          aria-current={active ? "page" : undefined}
          className={cn(
            base,
            active
              ? "bg-accent text-foreground shadow-[inset_0_0_0_1px_var(--border)]"
              : "text-foreground hover:bg-accent/70",
          )}
        >
          {content}
        </Link>
      </li>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div
        className={cn(
          "flex items-center",
          collapsed ? "flex-col gap-3" : "justify-between",
        )}
      >
        <Link href="/dashboard" aria-label="Vercaly.ai home" className="px-1">
          {collapsed ? <LogoMark className="text-primary" /> : <Logo />}
        </Link>
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden size-9 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-xs hover:text-foreground md:flex"
        >
          <PanelLeft className="size-4" aria-hidden />
        </button>
      </div>

      <hr className="border-border" />

      <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto">
        <div>
          {!collapsed && (
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              General menu
            </p>
          )}
          <ul className="space-y-1">{GENERAL.map((i) => row(i))}</ul>
        </div>
        <div>
          {!collapsed && (
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Support
            </p>
          )}
          <ul className="space-y-1">{SUPPORT.map((i) => row(i))}</ul>
        </div>
      </nav>

      {!collapsed && (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
          <span className="mb-3 flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="size-5" aria-hidden />
          </span>
          <p className="font-semibold">Premium Account!</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Upgrade to a premium account that unlocks more features.
          </p>
          <button
            type="button"
            onClick={() => toast.info("Paid plans are coming soon.")}
            className="mt-4 h-10 w-full rounded-lg bg-primary text-sm font-medium text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
          >
            Upgrade
          </button>
        </div>
      )}

      <SignOutButton redirectUrl="/">
        <button
          type="button"
          title="Sign out"
          className={cn(
            "flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-destructive/60 bg-card text-sm font-medium text-destructive transition-colors hover:bg-destructive/5",
          )}
        >
          <LogOut className="size-4" aria-hidden />
          {!collapsed && "Sign Out"}
        </button>
      </SignOutButton>
    </div>
  );
}
