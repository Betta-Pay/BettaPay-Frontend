"use client";

import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ChartFrame,
  ChartTooltipSurface,
} from "@/components/charts/ChartFrame";

export interface ClicksChartPoint {
  date: string;
  clicks: number;
  conversions?: number;
}

interface ClicksChartTooltipProps {
  active?: boolean;
  payload?: { value?: number; dataKey?: string; name?: string }[];
  label?: string;
}

const ChartTooltip = ({ active, payload, label }: ClicksChartTooltipProps) => {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const clicks = payload.find((item) => item.dataKey === "clicks")?.value;
  const conversions = payload.find(
    (item) => item.dataKey === "conversions"
  )?.value;

  return (
    <ChartTooltipSurface title={label}>
      <div className="space-y-1">
        {clicks !== undefined && (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full bg-primary"
                aria-hidden="true"
              />
              Clicks
            </span>
            <span className="font-bold text-foreground tabular-nums">
              {clicks.toLocaleString()}
            </span>
          </div>
        )}
        {conversions !== undefined && (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full bg-status-ok"
                aria-hidden="true"
              />
              Conversions
            </span>
            <span className="font-bold text-status-ok tabular-nums">
              {conversions.toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </ChartTooltipSurface>
  );
};

interface ClicksChartProps {
  data: ClicksChartPoint[];
  height?: number;
  isLoading?: boolean;
  title?: string;
  description?: string;
  framed?: boolean;
}

export default function ClicksChart({
  data,
  height = 260,
  isLoading = false,
  title,
  description,
  framed = false,
}: ClicksChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const isEmpty = !isLoading && data.length === 0;
  const hasConversions = data.some((point) => point.conversions !== undefined);

  return (
    <ChartFrame
      ariaLabel="Payment link clicks chart"
      title={title}
      description={description}
      height={height}
      isLoading={isLoading}
      isEmpty={isEmpty}
      framed={framed}
      emptyTitle="No clicks yet"
      emptyDescription="Click activity will appear here once visitors open this payment link."
      className={cn("w-full")}
    >
      <table className="sr-only" aria-label="Payment link clicks data table">
        <caption>Payment link clicks over time</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Clicks</th>
            {hasConversions && <th scope="col">Conversions</th>}
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => (
            <tr key={index}>
              <td>{row.date}</td>
              <td>{row.clicks}</td>
              {hasConversions && <td>{row.conversions ?? 0}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, bottom: 0, left: -16 }}
          accessibilityLayer
        >
          <defs>
            <linearGradient id="colorClicks" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="var(--primary)"
                stopOpacity={isDark ? 0.35 : 0.25}
              />
              <stop
                offset="95%"
                stopColor="var(--primary)"
                stopOpacity={isDark ? 0.04 : 0}
              />
            </linearGradient>
            {hasConversions && (
              <linearGradient id="colorConversions" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--status-ok)"
                  stopOpacity={isDark ? 0.3 : 0.2}
                />
                <stop
                  offset="95%"
                  stopColor="var(--status-ok)"
                  stopOpacity={0}
                />
              </linearGradient>
            )}
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted-foreground)" }}
            interval="preserveStartEnd"
            aria-label="Date"
          />
          <YAxis
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: "var(--muted-foreground)" }}
            aria-label="Clicks"
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="clicks"
            name="Clicks"
            stroke="var(--primary)"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#colorClicks)"
            dot={false}
            activeDot={{
              r: 5,
              fill: "var(--primary)",
              stroke: "var(--card)",
              strokeWidth: 2,
            }}
          />
          {hasConversions && (
            <Area
              type="monotone"
              dataKey="conversions"
              name="Conversions"
              stroke="var(--status-ok)"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorConversions)"
              dot={false}
              activeDot={{
                r: 4,
                fill: "var(--status-ok)",
                stroke: "var(--card)",
                strokeWidth: 2,
              }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
