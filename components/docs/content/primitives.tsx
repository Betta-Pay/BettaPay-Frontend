import { Info, TriangleAlert, Lightbulb } from 'lucide-react';
import { cn } from '@/lib/utils';
import { findNavItem } from '@/lib/docs/navigation';

// Small presentational primitives shared by every docs content section so prose,
// headings and callouts stay consistent. All pure — they render on the server.

/**
 * Shared scroll offset for every anchor target so deep links clear the sticky
 * header (64px) with breathing room. Centralised here so headings, sub-sections
 * and endpoint/error anchors all land at the same position.
 */
export const ANCHOR_OFFSET_CLASS = 'scroll-mt-24';

/**
 * Top-level section shell. `id` matches a section id in `lib/docs/navigation.ts`,
 * which is the single source of truth for its sidebar/breadcrumb/heading title —
 * content components never hardcode that label themselves.
 */
export function SectionShell({
  id,
  lead,
  children,
}: {
  id: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
}) {
  const title = findNavItem(id)!.title;
  return (
    <section
      id={id}
      className={cn(
        ANCHOR_OFFSET_CLASS,
        'min-w-0 max-w-full border-b border-border pb-16 pt-12 first:pt-0 last:border-0',
      )}
    >
      <h2
        id={`${id}-heading`}
        className={cn(
          ANCHOR_OFFSET_CLASS,
          'break-words text-2xl font-bold tracking-tight text-foreground sm:text-3xl',
        )}
      >
        {title}
      </h2>
      {lead && (
        <p className="mt-4 break-words text-base leading-relaxed text-muted-foreground">{lead}</p>
      )}
      {/* One consistent vertical rhythm for every section's top-level blocks. */}
      <div className="mt-8 min-w-0 max-w-full space-y-8">{children}</div>
    </section>
  );
}

/** A sub-topic within a section. Its `id` becomes an anchor and a TOC entry. */
export function SubSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 max-w-full">
      <h3
        id={id}
        className={cn(
          ANCHOR_OFFSET_CLASS,
          'break-words text-lg font-semibold tracking-tight text-foreground',
        )}
      >
        {title}
      </h3>
      <div className="mt-3 min-w-0 max-w-full space-y-4">{children}</div>
    </div>
  );
}

/** Body paragraph. */
export function P({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn('break-words text-sm leading-relaxed text-muted-foreground', className)}>
      {children}
    </p>
  );
}

/** Inline monospace token. */
export function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="break-words rounded bg-muted px-1.5 py-0.5 font-mono text-[0.8125rem] text-foreground">
      {children}
    </code>
  );
}

/** Ordered/unordered list wrappers with docs styling. */
export function Ul({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "ml-1 space-y-2 break-words text-sm leading-relaxed text-muted-foreground [&>li]:relative [&>li]:pl-5 [&>li]:before:absolute [&>li]:before:left-0 [&>li]:before:text-primary [&>li]:before:content-['▸']",
        className,
      )}
    >
      {children}
    </ul>
  );
}

export function Ol({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <ol
      className={cn(
        'ml-5 list-decimal space-y-2 break-words text-sm leading-relaxed text-muted-foreground marker:text-muted-foreground/70',
        className,
      )}
    >
      {children}
    </ol>
  );
}

const CALLOUT_STYLES = {
  info: { icon: Info, cls: 'border-info/30 bg-info/5', iconCls: 'text-info' },
  warning: {
    icon: TriangleAlert,
    cls: 'border-amber-500/30 bg-amber-500/5',
    iconCls: 'text-amber-600 dark:text-amber-400',
  },
  tip: {
    icon: Lightbulb,
    cls: 'border-emerald-500/30 bg-emerald-500/5',
    iconCls: 'text-emerald-600 dark:text-emerald-400',
  },
} as const;

/** Highlighted note box — used for gotchas like the base64url JWT caveat. */
export function Callout({
  variant = 'info',
  title,
  children,
}: {
  variant?: keyof typeof CALLOUT_STYLES;
  title?: string;
  children: React.ReactNode;
}) {
  const { icon: Icon, cls, iconCls } = CALLOUT_STYLES[variant];
  return (
    <div className={cn('flex max-w-full items-start gap-3 rounded-xl border p-4', cls)}>
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', iconCls)} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1 break-words text-sm leading-relaxed text-muted-foreground">
        {title && <p className="font-semibold text-foreground">{title}</p>}
        {children}
      </div>
    </div>
  );
}

const TABLE_MIN_WIDTHS = {
  sm: 'min-w-[480px]',
  md: 'min-w-[520px]',
  lg: 'min-w-[560px]',
} as const;

/**
 * Responsive docs table shell. The horizontal scroll container stays inside the
 * rounded border so wide tables never push the page sideways on small screens.
 */
export function Table({
  minWidth = 'sm',
  className,
  children,
}: {
  minWidth?: keyof typeof TABLE_MIN_WIDTHS;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-xl border border-border">
      <table
        className={cn('w-full border-collapse text-left', TABLE_MIN_WIDTHS[minWidth], className)}
      >
        {children}
      </table>
    </div>
  );
}

export function TableHeadRow({ children }: { children: React.ReactNode }) {
  return <tr className="bg-muted/40">{children}</tr>;
}

export function TableRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <tr className={cn('border-t border-border align-top', className)}>{children}</tr>;
}

export function TableHeaderCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={cn(
        'py-2.5 pr-4 text-xs font-semibold text-muted-foreground first:pl-4',
        className,
      )}
    >
      {children}
    </th>
  );
}

export function TableCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn('py-2.5 pr-4 first:pl-4', className)}>{children}</td>;
}
