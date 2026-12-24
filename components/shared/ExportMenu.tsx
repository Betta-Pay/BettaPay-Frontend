"use client";

import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useNotify } from '@/lib/hooks/useNotify';
import { cn } from '@/lib/utils';
import { buildCsv, escapeCsvField } from '@/lib/utils/csv';
import { sanitizeFilename } from '@/lib/utils/sanitize';

export type ExportFormat = 'csv' | 'pdf' | 'json';

interface FormatMeta {
  label: string;
  shortLabel: string;
  description: string;
  extension: string;
  Icon: LucideIcon;
}

const FORMAT_META: Record<ExportFormat, FormatMeta> = {
  csv: {
    label: 'Export as CSV',
    shortLabel: 'CSV',
    description: 'Spreadsheet (.csv)',
    extension: 'csv',
    Icon: FileSpreadsheet,
  },
  pdf: {
    label: 'Export as PDF',
    shortLabel: 'PDF',
    description: 'Document (.pdf)',
    extension: 'pdf',
    Icon: FileText,
  },
  json: {
    label: 'Export as JSON',
    shortLabel: 'JSON',
    description: 'Structured data (.json)',
    extension: 'json',
    Icon: FileJson,
  },
};

const DEFAULT_FORMATS: ExportFormat[] = ['csv', 'pdf', 'json'];

/**
 * Serialize a single CSV cell.
 *
 * Numbers and booleans are emitted raw (unquoted) so spreadsheet tools keep
 * them arithmetic-friendly; formula-triggering characters (=, +, -, @, \t, \r),
 * including =, +, - and @ behind leading whitespace, in string values are prefixed with a single quote to neutralize formula injection;
 * every other value goes through `escapeCsvField`, which quotes it and doubles
 * embedded quotes so commas, newlines and unicode characters survive a round-trip
 * through Excel / Google Sheets.
 */
export function serializeCell(value: unknown): string {
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  let str = value == null ? '' : String(value);
  if (/^(?:\s*[=+\-@]|[\t\r])/.test(str)) {
    str = `'${str}`;
  }
  return escapeCsvField(str);
}

function serializePdfCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

/** Yield to the main thread so a large export never freezes the tab. */
function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  try {
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    URL.revokeObjectURL(url);
  }
}

async function buildCsvBlob(
  headers: string[],
  rows: unknown[][],
  largeExportThreshold: number,
  chunkSize: number,
): Promise<Blob> {
  const headersLine = `${headers.map(escapeCsvField).join(',')}\n`;
  let serializedRows: string[];

  if (rows.length >= largeExportThreshold) {
    serializedRows = [];
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      for (const row of chunk) {
        serializedRows.push(row.map(serializeCell).join(','));
      }
      await yieldToMainThread();
    }
  } else {
    serializedRows = rows.map((row) => row.map(serializeCell).join(','));
  }

  const csv = buildCsv(headersLine, serializedRows);
  return new Blob([csv], { type: 'text/csv;charset=utf-8' });
}

async function buildJsonBlob(
  headers: string[],
  rows: unknown[][],
  largeExportThreshold: number,
  chunkSize: number,
): Promise<Blob> {
  const records: Record<string, unknown>[] = [];
  const toRecord = (row: unknown[]) => {
    const entry: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      entry[header] = row[index] ?? null;
    });
    return entry;
  };

  if (rows.length >= largeExportThreshold) {
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      for (const row of chunk) {
        records.push(toRecord(row));
      }
      await yieldToMainThread();
    }
  } else {
    for (const row of rows) {
      records.push(toRecord(row));
    }
  }

  return new Blob([JSON.stringify(records, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
}

async function buildPdfBlob(
  title: string,
  headers: string[],
  rows: unknown[][],
): Promise<Blob> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: headers.length > 5 ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`BettaPay — ${title}`, 14, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Generated ${new Date().toISOString().slice(0, 10)} · ${rows.length} rows`,
    14,
    22,
  );

  autoTable(doc, {
    startY: 28,
    head: [headers],
    body: rows.map((row) => headers.map((_, idx) => serializePdfCell(row[idx]))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [240, 165, 0], textColor: [2, 6, 23], fontStyle: 'bold' },
  });

  return doc.output('blob');
}

export interface ExportMenuProps {
  /**
   * Base filename — the date and format extension are appended automatically.
   * e.g. `"transactions"` → `bettapay_transactions_2026-08-21.csv`.
   */
  filename: string;
  /** Column headers, one per column, in display order. */
  headers: string[];
  /**
   * The dataset to export. Callers MUST pass the full filtered/sorted list —
   * never the visible page slice — so the download matches what the filters
   * show. Each row is an array of cell values matching `headers`.
   */
  rows: unknown[][];
  /** Disables the export menu trigger entirely (e.g. while offline). */
  disabled?: boolean;
  /** Reason shown in an accessible tooltip when the trigger is disabled. */
  disabledReason?: string;
  /** Reason shown in a tooltip when there are no rows available to export. */
  emptyReason?: string;
  /** Export formats exposed in the dropdown menu. Defaults to ['csv', 'pdf', 'json']. */
  formats?: ExportFormat[];
  /** Per-format disabled reasons shown in tooltips on disabled menu items. */
  disabledFormats?: Partial<Record<ExportFormat, string>>;
  /** Trigger button label. Defaults to "Export". */
  label?: string;
  /**
   * Datasets with at least this many rows are serialized asynchronously in
   * chunks (yielding between chunks) so the tab stays responsive, and the
   * button shows a "Preparing…" state while the file is being built.
   */
  largeExportThreshold?: number;
  /** Rows serialized per chunk before yielding to the main thread. */
  chunkSize?: number;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost' | 'destructive' | 'link';
  size?: 'default' | 'xs' | 'sm' | 'lg' | 'icon' | 'icon-xs' | 'icon-sm' | 'icon-lg';
  className?: string;
  id?: string;
}

/**
 * ExportMenu — an accessible dropdown export control for list views supporting
 * CSV, PDF, and JSON exports with loading feedback and disabled reason tooltips.
 */
export function ExportMenu({
  filename,
  headers,
  rows,
  disabled = false,
  disabledReason,
  emptyReason = 'No data available to export',
  formats = DEFAULT_FORMATS,
  disabledFormats,
  label = 'Export',
  largeExportThreshold = 1000,
  chunkSize = 250,
  variant = 'outline',
  size = 'default',
  className,
  id,
}: ExportMenuProps) {
  const notify = useNotify();
  const [activeFormat, setActiveFormat] = useState<ExportFormat | null>(null);
  const [lastExported, setLastExported] = useState<ExportFormat | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const isPreparing = activeFormat !== null;
  const isTriggerDisabled = disabled || isPreparing;

  const handleExport = async (format: ExportFormat) => {
    if (disabled || isPreparing) return;

    if (rows.length === 0) {
      notify.error('Nothing to export');
      setStatusMessage('Nothing to export');
      return;
    }

    const meta = FORMAT_META[format];
    setActiveFormat(format);
    setStatusMessage(`Preparing ${meta.shortLabel} export`);

    try {
      let blob: Blob;
      if (format === 'csv') {
        blob = await buildCsvBlob(headers, rows, largeExportThreshold, chunkSize);
      } else if (format === 'json') {
        blob = await buildJsonBlob(headers, rows, largeExportThreshold, chunkSize);
      } else {
        blob = await buildPdfBlob(filename, headers, rows);
      }

      const date = new Date().toISOString().slice(0, 10);
      const safeBase = sanitizeFilename(filename) || 'export';
      triggerDownload(blob, `bettapay_${safeBase}_${date}.${meta.extension}`);

      const successText =
        format === 'csv'
          ? `Exported ${rows.length} rows`
          : `Exported ${rows.length} rows as ${meta.shortLabel}`;
      notify.success(successText);
      setStatusMessage(`${meta.shortLabel} export complete`);
      setLastExported(format);

      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = setTimeout(() => {
        setLastExported(null);
      }, 2000);
    } catch {
      notify.error(`Failed to export ${meta.shortLabel}`);
      setStatusMessage(`${meta.shortLabel} export failed`);
    } finally {
      setActiveFormat(null);
    }
  };

  const triggerButton = (
    <Button
      id={id}
      type="button"
      variant={variant}
      size={size}
      className={cn('gap-2', className)}
      disabled={isTriggerDisabled}
      aria-disabled={isTriggerDisabled}
      aria-busy={isPreparing || undefined}
      aria-label={
        isPreparing
          ? `Preparing ${FORMAT_META[activeFormat].shortLabel} export`
          : label
      }
    >
      {isPreparing ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : lastExported ? (
        <Check className="text-success" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      <span>{isPreparing ? 'Preparing…' : label}</span>
      <ChevronDown className="size-3.5 opacity-70" aria-hidden="true" />
    </Button>
  );

  return (
    <TooltipProvider>
      <div className="inline-flex items-center">
        <span className="sr-only" role="status" aria-live="polite">
          {statusMessage}
        </span>

        <DropdownMenu>
          {disabled && disabledReason ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span
                    tabIndex={0}
                    aria-label={disabledReason}
                    data-testid="export-disabled-trigger"
                    className="inline-flex"
                  />
                }
              >
                <DropdownMenuTrigger render={triggerButton} />
              </TooltipTrigger>
              <TooltipContent>{disabledReason}</TooltipContent>
            </Tooltip>
          ) : (
            <DropdownMenuTrigger render={triggerButton} />
          )}

          <DropdownMenuContent align="end" className="w-60 rounded-xl border-border shadow-dropdown">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex items-center justify-between gap-2 px-2 py-1.5">
                <span>Export format</span>
                <span className="text-[11px] font-normal tabular-nums text-muted-foreground">
                  {rows.length} {rows.length === 1 ? 'row' : 'rows'}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />

              {formats.map((format) => {
                const meta = FORMAT_META[format];
                const isItemPreparing = activeFormat === format;
                const formatDisabledReason =
                  disabledFormats?.[format] ??
                  (rows.length === 0 ? emptyReason : undefined);
                const isItemDisabled =
                  Boolean(formatDisabledReason) || isPreparing;

                const item = (
                  <DropdownMenuItem
                    key={format}
                    disabled={isItemDisabled}
                    aria-disabled={isItemDisabled || undefined}
                    aria-label={
                      isItemPreparing
                        ? `Preparing ${meta.shortLabel} export`
                        : formatDisabledReason
                          ? `${meta.label} (${formatDisabledReason})`
                          : meta.label
                    }
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 cursor-pointer"
                    onClick={() => {
                      void handleExport(format);
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isItemPreparing ? (
                        <Loader2
                          className="size-4 shrink-0 animate-spin text-primary"
                          aria-hidden="true"
                        />
                      ) : (
                        <meta.Icon
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium leading-tight">
                          {meta.label}
                        </span>
                        <span className="text-[11px] text-muted-foreground leading-tight">
                          {isItemPreparing
                            ? 'Generating file…'
                            : formatDisabledReason ?? meta.description}
                        </span>
                      </div>
                    </div>

                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {meta.shortLabel}
                    </span>
                  </DropdownMenuItem>
                );

                if (formatDisabledReason) {
                  return (
                    <Tooltip key={format}>
                      <TooltipTrigger
                        render={<div className="w-full" />}
                      >
                        {item}
                      </TooltipTrigger>
                      <TooltipContent side="left">
                        {formatDisabledReason}
                      </TooltipContent>
                    </Tooltip>
                  );
                }

                return item;
              })}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </TooltipProvider>
  );
}
