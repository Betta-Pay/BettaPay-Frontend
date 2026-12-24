"use client";

import { useState, useEffect, useId, useMemo } from "react";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  ChartFrame,
  ChartTooltipSurface,
  type ChartTableData,
} from "@/components/charts/ChartFrame";
// Imported directly (not via the barrel) to keep this lazy-loaded chunk lean.
import { ErrorDisplay } from "@/components/shared/ErrorDisplay";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatDate, formatRate } from "@/lib/utils/format";

export interface FxRatePoint {
  date: string;
  rate: number;
  /** Optional secondary asset rate (e.g., XLM/NGN). When absent, the secondary series is not rendered. */
  secondaryRate?: number | null;
}

const MS_PER_DAY = 86_400_000;

export const FX_TIME_RANGES = [
  { label: "7D", name: "Last 7 days", days: 7 },
  { label: "30D", name: "Last 30 days", days: 30 },
  { label: "90D", name: "Last 90 days", days: 90 },
  { label: "All", name: "All history", days: null },
] as const;

export type FxTimeRange = (typeof FX_TIME_RANGES)[number]["label"];

const isRate = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Epoch ms for ISO dates only. Pre-formatted labels such as `Mar 3` carry no
 * year (`Date.parse` would invent 2001), so they are treated as undated.
 */
const toTime = (date: string): number =>
  /^\d{4}-\d{2}-\d{2}/.test(date) ? Date.parse(date) : Number.NaN;

const formatPointDate = (date: string, long = false): string => {
  const time = toTime(date);
  if (Number.isNaN(time)) return date;
  const hasTime = date.length > 10;
  return formatDate(time, undefined, {
    month: "short",
    day: "numeric",
    ...(long && { year: "numeric" }),
    ...(long && hasTime && { hour: "numeric", minute: "2-digit" }),
    // Date-only strings parse as UTC midnight; keep them on their own day.
    ...(!hasTime && { timeZone: "UTC" }),
  });
};

/**
 * Keeps the points inside `range`, measured back from the newest point rather
 * than from today so a lagging feed still fills the chart.
 */
export const filterByRange = (points: FxRatePoint[], range: FxTimeRange): FxRatePoint[] => {
  const days = FX_TIME_RANGES.find((r) => r.label === range)?.days;
  if (!days) return points;
  const newest = Math.max(...points.map((p) => toTime(p.date)));
  if (Number.isNaN(newest)) return points;
  return points.filter((p) => toTime(p.date) > newest - days * MS_PER_DAY);
};

export interface FxTooltipProps {
  active?: boolean;
  payload?: { value: number; name?: string; dataKey?: string }[];
  label?: string;
  currency?: string;
}

export const FxTooltip = ({ active, payload, label, currency = "NGN" }: FxTooltipProps) => {
  if (!active || !payload) return null;
  // Filter out empty / null secondary entries so tooltip doesn't show ghost values.
  const populated = payload.filter((p) => isRate(p.value));
  if (populated.length === 0) return null;

  return (
    <ChartTooltipSurface title={label ? formatPointDate(label, true) : undefined}>
      <dl className="space-y-1">
        {populated.map((entry) => {
          const isSecondary = entry.dataKey === "secondaryRate";
          return (
            <div
              key={entry.dataKey ?? entry.name}
              className="flex items-center justify-between gap-4"
            >
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  className={cn("size-2 rounded-full", isSecondary ? "bg-chart-2" : "bg-chart-1")}
                  aria-hidden="true"
                />
                {entry.name ?? (isSecondary ? "XLM/NGN" : "USDC/NGN")}
              </dt>
              <dd className="font-semibold tabular-nums text-foreground">
                {formatRate(entry.value, currency)}
              </dd>
            </div>
          );
        })}
      </dl>
    </ChartTooltipSurface>
  );
};

interface FxRateChartProps {
  height?: number;
  pairLabel?: string;
  currency?: string;
  /** Live rate history. When omitted or empty the chart renders an unavailable state. */
  data?: FxRatePoint[];
  /** Set when the caller's rate fetch failed — renders an in-chart error state. */
  error?: string | Error | null;
  onRetry?: () => void;
}

export default function FxRateChart({
  height = 240,
  pairLabel = "USDC/NGN",
  currency = "NGN",
  data,
  error = null,
  onRetry,
}: FxRateChartProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [range, setRange] = useState<FxTimeRange>("All");
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const gradientId = useId().replace(/:/g, "");

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Live history only: no series is fabricated when the caller has nothing to show.
  const history = useMemo(() => data ?? [], [data]);
  // Ranges need real dates; undated labels leave nothing to filter on.
  const canFilter = useMemo(
    () => history.length > 1 && history.every((d) => !Number.isNaN(toTime(d.date))),
    [history],
  );
  const chartData = useMemo(
    () => (canFilter ? filterByRange(history, range) : history),
    [canFilter, history, range],
  );

  // Guard each series: only render a series if it has at least one populated point.
  // This prevents ghost series / legend duplication when secondary asset is absent.
  const hasPrimary = useMemo(() => chartData.some((d) => isRate(d.rate)), [chartData]);
  const hasSecondary = useMemo(
    () => chartData.some((d) => isRate(d.secondaryRate)),
    [chartData],
  );

  const stats = useMemo(() => {
    const rates = chartData
      .map((d) => (hasPrimary ? d.rate : d.secondaryRate))
      .filter(isRate);
    if (rates.length === 0) return [];
    return [
      { label: "High", value: Math.max(...rates) },
      { label: "Low", value: Math.min(...rates) },
      { label: "Average", value: rates.reduce((sum, r) => sum + r, 0) / rates.length },
    ];
  }, [chartData, hasPrimary]);

  const pairName = pairLabel.replace("/", " to ");
  const chartLabel = `${pairName} exchange rate chart`;

  if (error) {
    return (
      <div className="w-full flex items-center justify-center" style={{ minHeight: height }}>
        <ErrorDisplay
          message={typeof error === "string" ? error : "Unable to load FX rate history."}
          onRetry={onRetry}
        />
      </div>
    );
  }

  // Judged on the full history, not the filtered window, so an empty range can
  // never hide the controls needed to leave it.
  if (!history.some((d) => isRate(d.rate) || isRate(d.secondaryRate))) {
    return (
      <div role="region" aria-label={chartLabel}>
        <ChartFrame
          ariaLabel={chartLabel}
          height={height}
          framed={false}
          isEmpty
          emptyTitle="No rate history available"
          emptyDescription={`${pairLabel} history will appear here once rates are recorded.`}
        >
          {null}
        </ChartFrame>
      </div>
    );
  }

  const formatCell = (value: number | null | undefined) =>
    isRate(value) ? formatRate(value, currency, { minDecimals: 0 }) : "—";

  const tableData: ChartTableData = {
    caption: `${pairName} exchange rate history`,
    columns: [
      { key: "date", label: "Date" },
      { key: "rate", label: `Exchange Rate (${currency})`, align: "right" },
      ...(hasSecondary
        ? [{ key: "secondary", label: `Secondary Rate (${currency})`, align: "right" as const }]
        : []),
    ],
    rows: chartData.map((row) => ({
      date: formatPointDate(row.date, true),
      rate: formatCell(row.rate),
      secondary: formatCell(row.secondaryRate),
    })),
  };

  const rangeControls = canFilter ? (
    <div
      role="group"
      aria-label="Time range"
      className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5"
    >
      {FX_TIME_RANGES.map(({ label, name }) => (
        <Button
          key={label}
          type="button"
          variant="ghost"
          size="xs"
          aria-label={name}
          aria-pressed={range === label}
          onClick={() => setRange(label)}
          className={cn(
            "h-7 px-2.5 text-xs font-semibold tabular-nums",
            range === label && "bg-card text-foreground shadow-xs hover:bg-card",
          )}
        >
          {label}
        </Button>
      ))}
    </div>
  ) : null;

  return (
    <div className="w-full min-w-0 space-y-4">
      <dl aria-label={`${pairLabel} rate summary`} className="grid grid-cols-3 gap-2 sm:gap-3">
        {stats.map(({ label, value }) => (
          <div
            key={label}
            className="min-w-0 rounded-xl border border-border bg-card px-2.5 py-2 sm:px-3"
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 break-words text-xs font-semibold tabular-nums text-foreground sm:text-sm">
              {formatRate(value, currency)}
            </dd>
          </div>
        ))}
      </dl>

      <ChartFrame
        ariaLabel={chartLabel}
        height={height}
        framed={false}
        actions={rangeControls}
        tableData={tableData}
      >
        <table className="sr-only" aria-label={`${pairName} exchange rate data table`}>
          <caption>{tableData.caption}</caption>
          <thead>
            <tr>
              {tableData.columns.map((col) => (
                <th key={col.key} scope="col">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableData.rows.map((row, index) => (
              <tr key={index}>
                {tableData.columns.map((col) => (
                  <td key={col.key}>{row[col.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>

        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <AreaChart
            data={chartData}
            margin={{ top: 4, right: 4, bottom: 0, left: isMobile ? 0 : -4 }}
            accessibilityLayer
          >
            <defs>
              <linearGradient id={`${gradientId}-primary`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={isDark ? 0.4 : 0.25} />
                <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={isDark ? 0.05 : 0} />
              </linearGradient>
              <linearGradient id={`${gradientId}-secondary`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--chart-2)" stopOpacity={isDark ? 0.35 : 0.2} />
                <stop offset="95%" stopColor="var(--chart-2)" stopOpacity={isDark ? 0.05 : 0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="date"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: string) => formatPointDate(value)}
              tick={{ fill: "var(--muted-foreground)" }}
              minTickGap={isMobile ? 24 : 16}
              aria-label="Date"
            />
            <YAxis
              fontSize={11}
              tickLine={false}
              axisLine={false}
              tickFormatter={(value: number) => formatRate(value, currency, { minDecimals: 0 })}
              tick={{ fill: "var(--muted-foreground)" }}
              domain={["auto", "auto"]}
              width={isMobile ? 56 : 68}
              className="tabular-nums"
              aria-label={`Exchange Rate (${currency})`}
            />
            <Tooltip
              content={<FxTooltip currency={currency} />}
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            />
            {/* A single series is already named by its context; only a second one needs a key. */}
            {hasPrimary && hasSecondary && (
              <Legend
                wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                iconType="plainline"
                formatter={(value) => <span className="text-foreground">{value}</span>}
              />
            )}
            {hasPrimary && (
              <Area
                type="monotone"
                dataKey="rate"
                name={pairLabel}
                stroke="var(--chart-1)"
                strokeWidth={2.5}
                fillOpacity={1}
                fill={`url(#${gradientId}-primary)`}
                dot={chartData.length === 1}
                activeDot={{ r: 5, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }}
              />
            )}
            {hasSecondary && (
              <Area
                type="monotone"
                dataKey="secondaryRate"
                name="XLM/NGN"
                stroke="var(--chart-2)"
                strokeWidth={2}
                fillOpacity={1}
                fill={`url(#${gradientId}-secondary)`}
                dot={chartData.length === 1}
                activeDot={{ r: 4, fill: "var(--chart-2)", stroke: "var(--card)", strokeWidth: 2 }}
                connectNulls={false}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </ChartFrame>
    </div>
  );
}
