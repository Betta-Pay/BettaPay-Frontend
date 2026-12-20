"use client";

import * as React from "react";
import { AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared header for onboarding wizard steps so every step shares identical
 * heading scale, spacing, and muted helper copy.
 */
export function StepSectionHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="space-y-1">
      <h2 className="font-heading text-lg font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <p className="text-sm text-muted-foreground">{description}</p>
    </header>
  );
}

/**
 * Inline field validation message with semantic destructive styling,
 * screen-reader alert semantics, and an optional DOM id for aria-describedby.
 */
export function StepFieldError({
  id,
  message,
}: {
  id?: string;
  message?: string;
}) {
  if (!message) return null;
  return (
    <p
      id={id}
      role="alert"
      className="flex items-start gap-1.5 text-xs font-medium text-destructive"
    >
      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export interface RadioCardOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  meta?: React.ReactNode;
}

/**
 * Accessible card-based radiogroup with unified borders, semantic focus states,
 * and Left/Right/Up/Down arrow-key navigation across every onboarding step.
 */
export function StepRadioCardGroup<T extends string>({
  ariaLabel,
  ariaLabelledBy,
  value,
  options,
  onChange,
  columnsClassName = "grid-cols-1 sm:grid-cols-2",
  align = "start",
}: {
  ariaLabel?: string;
  ariaLabelledBy?: string;
  value: string;
  options: readonly RadioCardOption<T>[];
  onChange: (value: T) => void;
  columnsClassName?: string;
  align?: "start" | "center";
}) {
  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (options.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % options.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + options.length) % options.length;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const nextOption = options[nextIndex];
    onChange(nextOption.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={cn("grid gap-3", columnsClassName)}
    >
      {options.map((option, index) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (index === 0 && !options.some((o) => o.value === value)) ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cn(
              "group relative flex w-full cursor-pointer rounded-xl border p-4 transition-all duration-150 outline-none",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              align === "center"
                ? "min-h-[84px] flex-col items-center justify-center text-center"
                : "items-start justify-between gap-3 text-left",
              selected
                ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/30"
                : "border-border bg-card hover:border-input hover:bg-muted/40",
            )}
          >
            {align === "center" ? (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-2.5 right-2.5 flex h-4 w-4 items-center justify-center rounded-full border transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background group-hover:border-foreground/40",
                  )}
                >
                  {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
                {option.badge && <div className="mb-1.5">{option.badge}</div>}
                <span className="text-sm font-semibold text-foreground">
                  {option.label}
                </span>
                {option.meta && <div className="mt-1">{option.meta}</div>}
              </>
            ) : (
              <>
                <div className="flex min-w-0 items-start gap-3">
                  {option.icon && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                        selected
                          ? "border-primary/40 bg-primary/15 text-foreground"
                          : "border-border bg-muted/50 text-muted-foreground group-hover:text-foreground",
                      )}
                    >
                      {option.icon}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {option.label}
                      </span>
                      {option.badge}
                    </div>
                    {option.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {option.description}
                      </p>
                    )}
                    {option.meta && <div className="mt-1">{option.meta}</div>}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background group-hover:border-foreground/40",
                  )}
                >
                  {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Shared preference row card wrapping a Toggle control so boolean options across
 * Currency and Settlement steps have identical framing and hierarchy.
 */
export function StepToggleCard({
  title,
  description,
  control,
}: {
  title: string;
  description: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="min-w-0 space-y-0.5">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}
