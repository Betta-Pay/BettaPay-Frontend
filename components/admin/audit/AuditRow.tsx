"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { entityHref } from "@/lib/audit/links";
import type { AuditEntry } from "@/lib/audit/types";
import { cn } from "@/lib/utils";
import { DiffView } from "./DiffView";

export function AuditRow({ entry, defaultOpen = false }: { entry: AuditEntry; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const href = entityHref(entry.entityType, entry.entityId);
  const panelId = `audit-diff-${entry.id}`;

  return (
    <li className="overflow-hidden rounded-xl border border-border bg-card shadow-card" data-testid="audit-row">
      <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:items-center sm:gap-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={panelId}
          className="self-start sm:order-last sm:self-center"
        >
          <ChevronRight
            className={cn("transition-transform motion-reduce:transition-none", open && "rotate-90")}
            aria-hidden="true"
          />
          {open ? "Hide diff" : "View diff"}
        </Button>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="font-mono">{entry.action}</Badge>
            <span className="text-xs text-muted-foreground">{entry.entityType}</span>
            {href ? (
              <Link href={href} className="inline-flex items-center gap-1 break-all rounded font-mono text-xs text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {entry.entityId}
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            ) : (
              <span className="break-all font-mono text-xs">{entry.entityId}</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
            {" · "}by {entry.actorId ?? "system"}
            {entry.ipAddress && <> · IP <span className="font-mono">{entry.ipAddress}</span></>}
          </p>
        </div>
      </div>
      {open && (
        <div id={panelId} className="border-t border-border bg-muted/40 p-4">
          <DiffView changes={entry.changes} />
        </div>
      )}
    </li>
  );
}
