"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import type { Role } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { AppSidebar } from "./app-sidebar";
import { Logo } from "./logo";

export function AppShell({
  children,
  role,
  plan,
}: {
  children: React.ReactNode;
  role: Role;
  plan: "free" | "pro";
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-foreground/30 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-[272px] border-r bg-sidebar transition-[transform,width] duration-200",
          "md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          collapsed && "md:w-[84px]",
        )}
      >
        <AppSidebar
          role={role}
          plan={plan}
          collapsed={collapsed}
          onToggleCollapsed={() => setCollapsed((c) => !c)}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b bg-sidebar px-4 md:hidden">
          <Link href="/dashboard" aria-label="Vercaly.ai home">
            <Logo />
          </Link>
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((o) => !o)}
            className="flex size-9 items-center justify-center rounded-lg border bg-card"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
        <div className="flex-1 px-4 pb-6 pt-4 md:px-5 md:pt-5">{children}</div>
      </div>
    </div>
  );
}
