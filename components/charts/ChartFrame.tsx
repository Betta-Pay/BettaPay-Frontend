"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared";
import { cn } from "@/lib/utils";

export interface ChartTableColumn {
  key: string;
  label: string;
  align?: "left" | "right";
}

export interface ChartTableData {
  caption?: string;
  columns: ChartTableColumn[];
  rows: Record<string, ReactNode>[];
}

export interface ChartTooltipSurfaceProps {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Shared dark/light theme-aware tooltip surface for Recharts custom tooltips.
 */
export function ChartTooltipSurface({
  title,
  children,
  className,
}: ChartTooltipSurfaceProps) {
  return (
    <div
      data-slot="chart-tooltip-surface"
      className={cn(
        "rounded-xl border border-border bg-popover px-3 py-2.5 text-sm text-popover-foreground shadow-dropdown backdrop-blur-sm",
        className,
      )}
    >
      {title && (
        <p className="mb-1 text-xs font-semibold text-foreground">{title}</p>
      )}
      {children}
    </div>
  );
}

export interface ChartFrameProps {
  /** Accessible name for the chart region. */
  ariaLabel: string;
  /** Optional standardized chart card title. */
  title?: ReactNode;
  /** Optional subtitle rendered beneath `title`. */
  description?: ReactNode;
  /** Optional header actions rendered beside the view toggle. */
  actions?: ReactNode;
  /** Deterministic desktop height — prevents recharts zero-size warnings in flex layouts. */
  height?: number;
  /** Responsive height on mobile viewports (<640px). Defaults to 85% of `height` (min 200px). */
  mobileHeight?: number;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  /** Optional structured data to enable the accessible chart/data-table toggle. */
  tableData?: ChartTableData;
  /** Initial view when `tableData` is provided. */
  defaultView?: "chart" | "table";
  /** Renders unified card chrome (border, background, padding) around the chart. */
  framed?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Shared shell for chart components: standardized header, responsive height,
 * loading/empty states, dark-mode Recharts tooltip & legend styling, and an
 * optional accessible data-table toggle.
 */
export function ChartFrame({
  ariaLabel,
  title,
  description,
  actions,
  height = 260,
  mobileHeight,
  isLoading = false,
  isEmpty = false,
  emptyTitle = "No chart data yet",
  emptyDescription = "Data will appear here once activity is recorded for this period.",
  tableData,
  defaultView = "chart",
  framed = true,
  className,
  children,
}: ChartFrameProps) {
  const [viewMode, setViewMode] = useState<"chart" | "table">(defaultView);
  const resolvedMobileHeight =
    mobileHeight ?? Math.max(200, Math.round(height * 0.85));

  const heightStyle = {
    "--chart-height": `${height}px`,
    "--chart-height-mobile": `${resolvedMobileHeight}px`,
    minHeight: resolvedMobileHeight,
  } as CSSProperties;

  const hasTableToggle = Boolean(tableData && tableData.columns.length > 0);
  const showHeader = Boolean(title || description || actions || hasTableToggle);

  const headerNode = showHeader ? (
    <div
      data-slot="chart-frame-header"
      className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between pb-3"
    >
      <div className="min-w-0 space-y-0.5">
        {title && (
          <h3 className="font-heading text-base font-semibold leading-snug text-foreground">
            {title}
          </h3>
        )}
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
      </div>

      {(actions || hasTableToggle) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
          {hasTableToggle && !isLoading && !isEmpty && (
            <div
              role="group"
              aria-label={`${ariaLabel} view mode`}
              className="inline-flex items-center rounded-lg border border-border bg-muted/50 p-0.5"
            >
              <Button
                type="button"
                variant={viewMode === "chart" ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={viewMode === "chart"}
                aria-label="Chart view"
                onClick={() => setViewMode("chart")}
                className={cn(
                  "h-7 px-2 text-xs",
                  viewMode === "chart" && "bg-card text-foreground shadow-xs",
                )}
              >
                <BarChart3 className="size-3.5" aria-hidden="true" />
                <span>Chart</span>
              </Button>
              <Button
                type="button"
                variant={viewMode === "table" ? "secondary" : "ghost"}
                size="xs"
                aria-pressed={viewMode === "table"}
                aria-label="Table view"
                onClick={() => setViewMode("table")}
                className={cn(
                  "h-7 px-2 text-xs",
                  viewMode === "table" && "bg-card text-foreground shadow-xs",
                )}
              >
                <Table2 className="size-3.5" aria-hidden="true" />
                <span>Table</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  ) : null;

  const wrapperClasses = cn(
    "w-full min-w-0",
    framed &&
      "rounded-xl border border-border/60 bg-card/60 p-3 sm:p-4 text-card-foreground shadow-xs",
    className,
  );

  if (isLoading) {
    return (
      <div className={wrapperClasses} data-slot="chart-frame">
        {headerNode}
        <div
          role="status"
          aria-label={`Loading ${ariaLabel}`}
          aria-busy="true"
          className="w-full h-[var(--chart-height-mobile)] sm:h-[var(--chart-height)]"
          style={heightStyle}
          data-testid="chart-loading"
        >
          <Skeleton className="h-full w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className={wrapperClasses} data-slot="chart-frame">
        {headerNode}
        <div
          role="status"
          aria-label={`${ariaLabel} empty`}
          className="w-full flex items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/20 h-[var(--chart-height-mobile)] sm:h-[var(--chart-height)]"
          style={heightStyle}
          data-testid="chart-empty"
        >
          <EmptyState
            icon={BarChart3}
            title={emptyTitle}
            description={emptyDescription}
            compact
          />
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      data-slot="chart-frame"
      className={wrapperClasses}
    >
      {headerNode}

      {hasTableToggle && tableData && viewMode === "table" ? (
        <div
          data-slot="chart-table-view"
          className="w-full overflow-auto rounded-lg border border-border/60 bg-background/60 h-[var(--chart-height-mobile)] sm:h-[var(--chart-height)]"
          style={heightStyle}
        >
          <Table aria-label={`${ariaLabel} data table`}>
            {tableData.caption && (
              <TableCaption className="pb-2">{tableData.caption}</TableCaption>
            )}
            <TableHeader>
              <TableRow>
                {tableData.columns.map((col) => (
                  <TableHead
                    key={col.key}
                    scope="col"
                    className={cn(col.align === "right" && "text-right")}
                  >
                    {col.label}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {tableData.rows.map((row, rowIndex) => (
                <TableRow key={rowIndex}>
                  {tableData.columns.map((col) => (
                    <TableCell
                      key={col.key}
                      className={cn(
                        "tabular-nums",
                        col.align === "right" && "text-right",
                      )}
                    >
                      {row[col.key] ?? "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div
          data-slot="chart-canvas"
          className={cn(
            "w-full relative min-h-0 h-[var(--chart-height-mobile)] sm:h-[var(--chart-height)]",
            // Unified dark/light theme surface for Recharts default tooltips and accessible legend alignment
            "[&_.recharts-default-tooltip]:!rounded-xl [&_.recharts-default-tooltip]:!border-border [&_.recharts-default-tooltip]:!bg-popover [&_.recharts-default-tooltip]:!text-popover-foreground [&_.recharts-default-tooltip]:!shadow-dropdown",
            "[&_.recharts-tooltip-label]:!font-semibold [&_.recharts-tooltip-label]:!text-foreground",
            "[&_.recharts-tooltip-item]:!text-popover-foreground",
            "[&_.recharts-default-legend]:!flex [&_.recharts-default-legend]:!flex-wrap [&_.recharts-default-legend]:!items-center [&_.recharts-default-legend]:!justify-end [&_.recharts-default-legend]:!gap-x-4 [&_.recharts-default-legend]:!gap-y-1",
          )}
          style={heightStyle}
        >
          {/* Absolute fill keeps ResponsiveContainer sized even inside flex parents. */}
          <div className="absolute inset-0 min-h-[1px] min-w-[1px]">
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
