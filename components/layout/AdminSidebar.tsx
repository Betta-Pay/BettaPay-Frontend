"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/navigation/routes";
import {
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { adminNavGroups } from "@/lib/navigation/adminNav";
import { stripLocalePrefix } from "@/lib/i18n/locales";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// ---------------------------------------------------------------------------
// Active-link helper — mirrors MerchantSidebar's exact match + sub-path logic
// ---------------------------------------------------------------------------

export function isNavItemActive(pathname: string, href: string): boolean {
  const normalized = stripLocalePrefix(pathname || "");
  return normalized === href || normalized.startsWith(href + "/");
}

const STORAGE_KEY = "bettapay:sidebar:admin:collapsed";
const SIDEBAR_ID = "admin-sidebar";

// ---------------------------------------------------------------------------
// AdminSidebar
// ---------------------------------------------------------------------------

export const AdminSidebar = () => {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        setCollapsed(stored === "true");
      }
    } catch {
      // ignore
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed, mounted]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, []);

  // Keyboard shortcut: Cmd/Ctrl + B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleCollapsed]);

  return (
    <TooltipProvider>
      <aside
        id={SIDEBAR_ID}
        className={cn(
          "h-full flex-col bg-card border-r border-border hidden md:flex flex-shrink-0 transition-all duration-300 ease-in-out select-none relative",
          collapsed ? "w-16" : "w-64"
        )}
        aria-label="Admin navigation"
      >
        {/* Logo / Brand header */}
        <div
          className={cn(
            "p-4 border-b border-border flex-shrink-0 flex items-center",
            collapsed ? "justify-center px-2" : "justify-between gap-2"
          )}
        >
          <Link
            href={ROUTES.OVERVIEW}
            className={cn(
              "flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg min-w-0 group",
              collapsed && "justify-center"
            )}
            aria-label="BettaPay Admin — go to overview"
          >
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>

            {!collapsed && (
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-heading font-bold text-lg tracking-tight text-foreground truncate">
                  BettaPay
                </span>
                <span className="text-[10px] font-semibold tracking-wider uppercase text-primary mt-0.5">
                  Admin Console
                </span>
              </div>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-controls={SIDEBAR_ID}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 shadow-xs focus-visible:ring-2 focus-visible:ring-primary"
            title={collapsed ? "Expand (⌘B)" : "Collapse (⌘B)"}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation links grouped by domain */}
        <nav
          className="flex-1 px-2.5 py-4 space-y-4 overflow-y-auto"
          aria-label="Admin menu"
        >
          {adminNavGroups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => {
                const active = isNavItemActive(pathname ?? "", item.href);
                const Icon = item.icon as unknown as React.ComponentType<{
                  className?: string;
                }>;

                const navLink = (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      collapsed && "justify-center px-2",
                      active
                        ? "bg-primary/10 text-primary font-semibold border border-primary/25"
                        : "font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground border border-transparent"
                    )}
                  >
                    <Icon
                      className={cn(
                        "w-4 h-4 flex-shrink-0 transition-colors",
                        active
                          ? "text-primary"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                      aria-hidden="true"
                    />
                    {!collapsed && (
                      <span className="truncate flex-1">{item.label}</span>
                    )}
                    {collapsed && <span className="sr-only">{item.label}</span>}

                    {active && !collapsed && (
                      <span
                        className="ml-auto w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                );

                if (collapsed) {
                  return (
                    <Tooltip key={item.href}>
                      <TooltipTrigger
                        render={<span className="block w-full">{navLink}</span>}
                      />
                      <TooltipContent
                        side="right"
                        className="font-medium text-xs"
                      >
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return navLink;
              })}
            </div>
          ))}
        </nav>

        {/* Keyboard shortcut hint when expanded */}
        {!collapsed && (
          <div className="px-4 py-2 border-t border-border/50 text-[11px] text-muted-foreground flex items-center justify-between">
            <span>Toggle sidebar</span>
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-muted/60 text-[10px] font-mono font-medium">
              ⌘B
            </kbd>
          </div>
        )}

        {/* Footer — admin user identity */}
        <div className="p-3 border-t border-border bg-card flex-shrink-0">
          <div
            className={cn(
              "flex items-center gap-3 rounded-xl transition-colors",
              collapsed
                ? "justify-center p-1.5"
                : "px-2.5 py-2 border border-border/60 bg-muted/30"
            )}
          >
            <div
              className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground flex-shrink-0 shadow-xs"
              aria-hidden="true"
            >
              SA
            </div>

            {!collapsed && (
              <div className="flex flex-col min-w-0 flex-1">
                <span className="text-xs font-semibold text-foreground truncate">
                  System Admin
                </span>
                <span className="text-[11px] text-primary flex items-center gap-1.5 font-medium mt-0.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full inline-block bg-primary flex-shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">Superuser</span>
                </span>
              </div>
            )}
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
};
