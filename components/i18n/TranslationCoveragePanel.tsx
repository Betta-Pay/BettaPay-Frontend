"use client";

import { useEffect, useMemo, useState } from "react";
import { Languages, X } from "lucide-react";
import { useTranslation } from "react-i18next";

import { defaultLocale } from "@/lib/i18n/locales";
import { cn } from "@/lib/utils";

type Dict = Record<string, unknown>;

/** Flatten a nested translation object into dot-notation key → string value. */
function flattenEntries(value: unknown, prefix = "", out: Record<string, string> = {}) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    if (typeof value === "string") out[prefix] = value;
    return out;
  }
  for (const [key, child] of Object.entries(value as Dict)) {
    flattenEntries(child, prefix ? `${prefix}.${key}` : key, out);
  }
  return out;
}

/**
 * Dev-only translation coverage panel.
 *
 * A floating toggle that reveals every key missing from the active locale
 * (compared to the reference `en` dictionary) alongside its English fallback,
 * so translation drift is visible during development. Renders nothing in a
 * production build.
 */
export function TranslationCoveragePanel() {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);

  const activeLng = i18n.resolvedLanguage || i18n.language || defaultLocale;

  const { totalCount, missing } = useMemo(() => {
    const enBundle = (i18n.getResourceBundle?.(defaultLocale, "translation") ?? {}) as Dict;
    const activeBundle = (i18n.getResourceBundle?.(activeLng, "translation") ?? {}) as Dict;
    const enEntries = flattenEntries(enBundle);
    const activeEntries = flattenEntries(activeBundle);
    const allKeys = Object.keys(enEntries);

    const missingKeys = allKeys
      .filter((key) => {
        const value = activeEntries[key];
        return typeof value !== "string" || value.trim() === "";
      })
      .map((key) => ({ key, fallback: enEntries[key] }));

    return { totalCount: allKeys.length, missing: missingKeys };
  }, [i18n, activeLng]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Never ship the panel to end users.
  if (process.env.NODE_ENV === "production") return null;

  const isComplete = missing.length === 0;
  const translatedCount = Math.max(0, totalCount - missing.length);

  return (
    <div
      data-testid="i18n-coverage-panel"
      className="fixed bottom-20 right-4 z-40 flex flex-col items-end gap-2 md:bottom-4 print:hidden"
    >
      {open && (
        <section
          id="i18n-coverage-panel"
          aria-label="Translation coverage"
          className="max-h-80 w-80 overflow-hidden rounded-xl border border-border bg-popover/95 text-xs text-popover-foreground shadow-dropdown backdrop-blur-md"
        >
          <header className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Languages className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span className="font-semibold truncate">
                i18n coverage — {activeLng.toUpperCase()}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                data-testid="i18n-missing-count"
                className={cn(
                  "rounded-full border px-2 py-0.5 text-[11px] font-medium tabular-nums",
                  isComplete
                    ? "border-status-ok-border bg-status-ok-bg text-status-ok"
                    : "border-status-warn-border bg-status-warn-bg text-status-warn",
                )}
              >
                {missing.length} missing
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close translation coverage panel"
                className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </header>

          <div className="max-h-64 overflow-auto p-3">
            {totalCount > 0 && (
              <p className="mb-2 text-[11px] text-muted-foreground tabular-nums">
                {translatedCount}/{totalCount} keys translated
              </p>
            )}

            {isComplete ? (
              <p className="text-muted-foreground">
                All keys translated for this locale.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {missing.map(({ key, fallback }) => (
                  <li
                    key={key}
                    data-testid="i18n-missing-key"
                    className="rounded-lg border border-border/60 bg-muted/40 p-2"
                  >
                    <code className="block text-[11px] font-semibold text-foreground break-all">
                      {key}
                    </code>
                    <div className="mt-0.5 text-muted-foreground break-words">
                      {fallback}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="i18n-coverage-panel"
        aria-label={`i18n coverage (${missing.length} missing)`}
        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Languages className="size-3.5 shrink-0" aria-hidden="true" />
        <span>i18n</span>
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
            isComplete
              ? "bg-status-ok-bg text-status-ok"
              : "bg-status-warn-bg text-status-warn",
          )}
        >
          {missing.length}
        </span>
      </button>
    </div>
  );
}
