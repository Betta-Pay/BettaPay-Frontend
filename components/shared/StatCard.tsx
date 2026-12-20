"use client";

import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { STATUS_TONE_BADGE, type StatusTone } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

export interface StatCardTrend {
  label: string;
  icon?: LucideIcon;
  tone?: StatusTone;
  /** Legacy color hint; mapped onto semantic `--status-*` tones. */
  color?: string;
}

export interface StatCardProps {
  title: string;
  value: React.ReactNode;
  icon?: LucideIcon;
  trend?: StatCardTrend;
  color?: "amber" | "blue" | "emerald" | "purple" | "primary";
  variant?: "default" | "destructive";
  className?: string;
}

const ICON_TONE_MAP: Record<NonNullable<StatCardProps["color"]>, StatusTone> = {
  amber: "warn",
  primary: "warn",
  blue: "info",
  emerald: "ok",
  purple: "progress",
};

function resolveTrendTone(
  trend: StatCardTrend,
  isDestructive: boolean
): StatusTone {
  if (trend.tone) {
    return trend.tone;
  }

  const hint = trend.color?.toLowerCase() ?? "";
  if (hint.includes("emerald") || hint.includes("success") || hint.includes("status-ok")) {
    return "ok";
  }
  if (hint.includes("primary") || hint.includes("amber") || hint.includes("warn")) {
    return "warn";
  }
  if (hint.includes("destructive") || hint.includes("red") || hint.includes("down")) {
    return "down";
  }
  if (hint.includes("info") || hint.includes("blue")) {
    return "info";
  }
  if (hint.includes("purple") || hint.includes("progress")) {
    return "progress";
  }

  return isDestructive ? "down" : "neutral";
}

export function StatCard({
  title,
  value,
  icon: Icon,
  trend,
  color,
  variant = "default",
  className,
}: StatCardProps) {
  const isDestructive = variant === "destructive";
  const iconTone: StatusTone = isDestructive
    ? "down"
    : color
      ? ICON_TONE_MAP[color]
      : "neutral";

  const trendTone = trend ? resolveTrendTone(trend, isDestructive) : null;
  const TrendIcon = trend?.icon;

  return (
    <Card
      data-slot="stat-card"
      className={cn(
        "gap-0 py-0 border bg-card shadow-card transition-shadow hover:shadow-card-hover",
        isDestructive ? "border-status-down-border" : "border-border",
        className
      )}
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
        <CardTitle
          className={cn(
            "min-w-0 font-sans leading-snug tracking-wider uppercase",
            isDestructive
              ? "text-xs font-semibold text-status-down"
              : "text-xs font-semibold text-muted-foreground"
          )}
        >
          {title}
        </CardTitle>
        {Icon && (
          <div
            data-slot="stat-icon"
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-lg border",
              STATUS_TONE_BADGE[iconTone]
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
          </div>
        )}
      </CardHeader>

      <CardContent className="px-4 pt-0 pb-4 sm:px-5 sm:pb-5">
        <div
          data-slot="stat-value"
          className={cn(
            "text-2xl font-bold tracking-tight tabular-nums leading-tight sm:text-[1.625rem]",
            isDestructive ? "text-status-down" : "text-foreground"
          )}
        >
          {value}
        </div>
        {trend && trendTone && (
          <div className="mt-2.5 flex items-center">
            <span
              data-slot="stat-trend"
              data-tone={trendTone}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium leading-tight",
                STATUS_TONE_BADGE[trendTone]
              )}
            >
              {TrendIcon && (
                <TrendIcon className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{trend.label}</span>
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
