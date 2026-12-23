"use client";

import { Minus, Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui";
import { diffJson, formatDiffValue, type DiffKind } from "@/lib/audit/diff";
import type { AuditChanges } from "@/lib/audit/types";
import { STATUS_TONE_BADGE, type StatusVariant } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

const KIND: Record<DiffKind, { label: string; Icon: typeof Plus; variant: StatusVariant }> = {
  added: { label: "Added", Icon: Plus, variant: "success" },
  removed: { label: "Removed", Icon: Minus, variant: "error" },
  modified: { label: "Modified", Icon: Pencil, variant: "warning" },
};

const SIDE = {
  before: { label: "Before", sign: "−", tone: STATUS_TONE_BADGE.down },
  after: { label: "After", sign: "+", tone: STATUS_TONE_BADGE.ok },
} as const;

/** One side of a change, on the opaque red/green status surface for the active theme. */
function DiffLine({ side, value }: { side: keyof typeof SIDE; value: unknown }) {
  const { label, sign, tone } = SIDE[side];
  return (
    <div className={cn("flex gap-2 rounded-md border px-2.5 py-1.5 font-mono text-xs", tone)}>
      <span aria-hidden="true" className="select-none font-semibold">{sign}</span>
      <span className="sr-only">{label}: </span>
      <span className="min-w-0 whitespace-pre-wrap break-all" data-testid={`diff-${side}`}>
        {formatDiffValue(value)}
      </span>
    </div>
  );
}

/**
 * Structured diff of an audit entry's `changes`: one row per changed field,
 * labelled added / removed / modified (icon + word, not colour alone). The raw
 * before/after JSON stays available underneath for exact inspection.
 */
export function DiffView({ changes }: { changes: AuditChanges | null }) {
  if (!changes) {
    return <p className="text-sm text-muted-foreground">No change details were recorded for this event.</p>;
  }
  const rows = diffJson(changes.before, changes.after);

  return (
    <div className="space-y-3">
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Before and after are identical.</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card" aria-label="Changed fields">
          {rows.map((row) => {
            const { label, Icon, variant } = KIND[row.kind];
            return (
              <li key={`${row.kind}:${row.path}`} className="grid gap-2 p-3 sm:grid-cols-[minmax(10rem,16rem)_1fr] sm:gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-2 self-start">
                  <Badge variant={variant}>
                    <Icon aria-hidden="true" />
                    {label}
                  </Badge>
                  <code className="break-all font-mono text-xs font-semibold text-foreground">{row.path}</code>
                </div>
                <div className="min-w-0 space-y-1">
                  {row.kind !== "added" && <DiffLine side="before" value={row.before} />}
                  {row.kind !== "removed" && <DiffLine side="after" value={row.after} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <details className="text-xs">
        <summary className="w-fit cursor-pointer rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Raw before / after JSON
        </summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(["before", "after"] as const).map((side) => (
            <div key={side} className="min-w-0">
              <p className="mb-1 font-semibold">{SIDE[side].label}</p>
              <pre className="max-h-64 overflow-auto rounded-lg border border-border bg-muted p-3 font-mono text-foreground">{JSON.stringify(changes[side], null, 2) ?? "null"}</pre>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
