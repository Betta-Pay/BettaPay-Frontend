"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CornerDownLeft, Search, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/lib/store/authStore";
import { useWalletStore } from "@/lib/store/walletStore";
import { ROUTES } from "@/lib/navigation/routes";
import { extractLocaleFromPathname } from "@/lib/i18n/locales";
import {
  actionsForRole,
  type CommandAction,
  type CommandContext,
  type CommandRole,
} from "@/lib/command/actions";
import { fuzzyRank } from "@/lib/command/fuzzy";
import { COMMAND_PALETTE_OPEN_EVENT } from "@/lib/command/open";
import { useRecentCommands } from "@/lib/hooks/useRecentCommands";

interface CommandPaletteProps {
  /** Which action set to expose. Admin layouts pass "admin". */
  role: CommandRole;
}

interface CommandSection {
  id: string;
  label: string;
  items: CommandAction[];
  isRecent?: boolean;
}

const GROUP_ORDER: CommandAction["group"][] = ["Navigation", "Create", "Account"];

function buildLocalizedLoginPath(pathname: string | null | undefined): string {
  const currentPath =
    pathname || (typeof window !== "undefined" ? window.location.pathname : "");
  const localeMatch = extractLocaleFromPathname(currentPath);
  return localeMatch ? `/${localeMatch.locale}${ROUTES.LOGIN}` : ROUTES.LOGIN;
}

/**
 * Global launcher opened with ⌘K / Ctrl+K or the topbar button (issue #459).
 *
 * - Focus moves into the input on open; Esc closes and restores focus to the
 *   element that had it before.
 * - Fully keyboard operable: ↑/↓ move the selection, Enter runs it, Home/End
 *   jump. The active row id is mirrored via `aria-activedescendant` and the
 *   result count is announced in a live region.
 * - Actions are role-filtered by `actionsForRole`, so admins never see
 *   merchant-only actions and vice-versa.
 */
export function CommandPalette({ role }: CommandPaletteProps) {
  const router = useRouter();
  const pathname = usePathname();
  const logout = useAuthStore((s) => s.logout);
  const network = useWalletStore((s) => s.network);
  const setNetwork = useWalletStore((s) => s.setNetwork);
  const { recent, push: pushRecent } = useRecentCommands(role);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const ctx: CommandContext = useMemo(
    () => ({
      role,
      navigate: (href) => router.push(href),
      logout: async () => {
        try {
          await logout();
        } catch {
          // Local auth state is already cleared; still redirect to login.
        }
        router.push(buildLocalizedLoginPath(pathname));
      },
      switchNetwork: () => setNetwork(network === "testnet" ? "public" : "testnet"),
    }),
    [role, router, pathname, logout, network, setNetwork],
  );

  const allActions = useMemo(() => actionsForRole(role), [role]);

  // Group actions into visual sections while preserving a synchronized flat list
  // so keyboard navigation (ArrowUp/Down/Home/End/Enter) matches DOM order.
  const sections = useMemo<CommandSection[]>(() => {
    const trimmed = query.trim();
    const ranked = fuzzyRank(query, allActions, (a) => [
      a.title,
      ...(a.keywords ?? []),
    ]).map((r) => r.item);

    const out: CommandSection[] = [];

    if (trimmed === "") {
      const byId = new Map(allActions.map((a) => [a.id, a]));
      const recentActions = recent
        .map((id) => byId.get(id))
        .filter((a): a is CommandAction => Boolean(a));

      if (recentActions.length > 0) {
        out.push({
          id: "recent",
          label: "Recent",
          items: recentActions,
          isRecent: true,
        });
      }

      const recentIds = new Set(recentActions.map((a) => a.id));
      const remaining = ranked.filter((a) => !recentIds.has(a.id));

      for (const group of GROUP_ORDER) {
        const items = remaining.filter((a) => a.group === group);
        if (items.length > 0) {
          out.push({
            id: group.toLowerCase(),
            label: group,
            items,
          });
        }
      }
      return out;
    }

    // For active search queries, order groups by their top fuzzy-ranked match
    // so index 0 is always the strongest match across the palette.
    const grouped = new Map<CommandAction["group"], CommandAction[]>();
    for (const item of ranked) {
      const bucket = grouped.get(item.group);
      if (bucket) bucket.push(item);
      else grouped.set(item.group, [item]);
    }

    grouped.forEach((items, group) => {
      out.push({
        id: group.toLowerCase(),
        label: group,
        items,
      });
    });

    return out;
  }, [query, allActions, recent]);

  const results = useMemo<CommandAction[]>(
    () => sections.flatMap((section) => section.items),
    [sections],
  );

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    // Restore focus to wherever it was (accessibility requirement).
    restoreFocusRef.current?.focus?.();
    restoreFocusRef.current = null;
  }, []);

  const run = useCallback(
    async (action: CommandAction | undefined) => {
      if (!action) return;
      pushRecent(action.id);
      close();
      if (action.href) {
        ctx.navigate(action.href);
      } else if (action.run) {
        await action.run(ctx);
      }
    },
    [ctx, pushRecent, close],
  );

  // --- Global open shortcut + custom event -------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        restoreFocusRef.current = (document.activeElement as HTMLElement) ?? null;
        setOpen((v) => !v);
      }
    };
    const onOpenEvent = () => {
      restoreFocusRef.current = (document.activeElement as HTMLElement) ?? null;
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(COMMAND_PALETTE_OPEN_EVENT, onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(COMMAND_PALETTE_OPEN_EVENT, onOpenEvent);
    };
  }, []);

  // Focus the input whenever the palette opens.
  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      // rAF so the element exists and is focusable.
      const id = requestAnimationFrame(() => inputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open]);

  // Keep the selection in range and scrolled into view.
  useEffect(() => {
    setActiveIndex((i) => Math.min(i, Math.max(0, results.length - 1)));
  }, [results.length]);

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex]);

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActiveIndex((i) => (results.length ? (i + 1) % results.length : 0));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActiveIndex((i) =>
          results.length ? (i - 1 + results.length) % results.length : 0,
        );
        break;
      case "Home":
        e.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        e.preventDefault();
        setActiveIndex(Math.max(0, results.length - 1));
        break;
      case "Enter":
        e.preventDefault();
        void run(results[activeIndex]);
        break;
      case "Escape":
        e.preventDefault();
        close();
        break;
    }
  };

  if (!open) return null;

  let flatIndex = 0;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 backdrop-blur-sm p-4 pt-[12vh]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-surface-xl"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder="Search actions, pages…"
            className="w-full bg-transparent py-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-palette-list"
            aria-activedescendant={
              results[activeIndex] ? `cmd-opt-${results[activeIndex].id}` : undefined
            }
            aria-autocomplete="list"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear
            </button>
          )}
          <kbd className="hidden shrink-0 items-center rounded-md border border-border bg-muted/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground shadow-xs sm:inline-flex">
            Esc
          </kbd>
        </div>

        {/* Grouped Command List */}
        <div
          ref={listRef}
          id="command-palette-list"
          role="listbox"
          aria-label="Commands"
          className="max-h-[52vh] overflow-y-auto p-2 space-y-2"
        >
          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted/60 text-muted-foreground">
                <SearchX className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                No matching commands for &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                Try searching for a page name, payment action, or account setting.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                className="mt-4 inline-flex items-center rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-xs hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear search
              </button>
            </div>
          ) : (
            sections.map((section) => {
              const headingId = `cmd-group-${section.id}`;
              return (
                <div
                  key={section.id}
                  role="group"
                  aria-labelledby={headingId}
                  className="space-y-1"
                >
                  <p
                    id={headingId}
                    className="px-2.5 pt-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
                  >
                    {section.label}
                  </p>
                  {section.items.map((action) => {
                    const index = flatIndex++;
                    const Icon = action.icon;
                    const isActive = index === activeIndex;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        id={`cmd-opt-${action.id}`}
                        data-index={index}
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => void run(action)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left text-sm transition-colors outline-none",
                          isActive
                            ? "border-primary/30 bg-primary/10 text-foreground shadow-xs"
                            : "border-transparent text-foreground/85 hover:bg-muted/70 hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
                            isActive
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="flex-1 truncate font-medium">
                          {action.title}
                        </span>
                        {section.isRecent && (
                          <span className="shrink-0 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {action.group}
                          </span>
                        )}
                        {isActive && (
                          <kbd
                            aria-hidden="true"
                            className="hidden shrink-0 items-center gap-1 rounded-md border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs sm:inline-flex"
                          >
                            <CornerDownLeft className="h-2.5 w-2.5" aria-hidden="true" />
                            <span>Run</span>
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Navigation Hints Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-4 py-2 text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex min-w-[1.25rem] items-center justify-center rounded border border-border bg-card px-1 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
                ↑
              </kbd>
              <kbd className="inline-flex min-w-[1.25rem] items-center justify-center rounded border border-border bg-card px-1 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
                ↓
              </kbd>
              <span>Navigate</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="inline-flex min-w-[1.25rem] items-center justify-center rounded border border-border bg-card px-1 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
                ↵
              </kbd>
              <span>Select</span>
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <kbd className="inline-flex items-center justify-center rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
                Esc
              </kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="hidden items-center gap-1 sm:inline-flex">
            <kbd className="inline-flex items-center justify-center rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground shadow-xs">
              ⌘K
            </kbd>
            <span>Toggle</span>
          </span>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {results.length} command{results.length === 1 ? "" : "s"} available
        </p>
      </div>
    </div>
  );
}

export default CommandPalette;
