"use client";

import { useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

export interface PayloadView {
  /** Short format name shown on the switcher, e.g. `JSON` or `XDR`. */
  format: string;
  content: string;
  /** Break long unspaced strings (base64 XDR) instead of scrolling sideways. */
  wrap?: boolean;
}

interface PayloadInspectorProps {
  /** Names the payload in the toggle, copy feedback and region label. */
  label: string;
  views: PayloadView[];
}

/** Collapsed-by-default code viewer with an optional JSON/XDR switch. */
export function PayloadInspector({ label, views }: PayloadInspectorProps) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState(views[0]?.format);
  const panelId = useId();
  const active = views.find((view) => view.format === format) ?? views[0];

  if (!active) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <ChevronRight
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
            open && 'rotate-90',
          )}
          aria-hidden="true"
        />
        {label}
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {views.map((view) => view.format).join(' / ')}
        </span>
      </button>

      <div id={panelId} hidden={!open} className="border-t border-border">
        <div className="flex items-center justify-between gap-2 px-2 py-1.5">
          {views.length > 1 ? (
            <div
              role="group"
              aria-label={`${label} format`}
              className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5"
            >
              {views.map((view) => (
                <Button
                  key={view.format}
                  type="button"
                  variant="ghost"
                  size="xs"
                  aria-pressed={view === active}
                  onClick={() => setFormat(view.format)}
                  className={cn(
                    'h-7',
                    view === active && 'bg-card text-foreground shadow-xs hover:bg-card',
                  )}
                >
                  {view.format}
                </Button>
              ))}
            </div>
          ) : (
            <span className="px-1 text-xs text-muted-foreground">{active.format}</span>
          )}
          <CopyButton value={active.content} label={`${label} ${active.format}`} />
        </div>
        <pre
          // Focusable so keyboard users can scroll it.
          tabIndex={0}
          role="region"
          aria-label={`${label} ${active.format}`}
          className={cn(
            'max-h-64 overflow-auto border-t border-border bg-background p-3 font-mono text-xs leading-relaxed tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
            active.wrap && 'whitespace-pre-wrap break-all',
          )}
        >
          {active.content}
        </pre>
      </div>
    </div>
  );
}
