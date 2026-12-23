import type { ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { truncateAddress } from '@/lib/utils/format';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';

export const DetailSection = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-2">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
      {title}
    </h3>
    {children}
  </section>
);

/** Bordered list of label/value rows. */
export const DetailList = ({ children }: { children: ReactNode }) => (
  <dl className="divide-y divide-border rounded-xl border border-border bg-card px-3">
    {children}
  </dl>
);

export const DetailRow = ({
  label,
  children,
  copyValue,
}: {
  label: string;
  children: ReactNode;
  copyValue?: string | null;
}) => (
  <div className="flex min-h-11 items-center justify-between gap-4 py-1.5">
    <dt className="shrink-0 text-xs text-muted-foreground">{label}</dt>
    <dd className="flex min-w-0 items-center justify-end gap-1 text-right text-sm font-medium tabular-nums text-foreground [overflow-wrap:anywhere]">
      {children}
      {copyValue ? <CopyButton value={copyValue} label={label} /> : null}
    </dd>
  </div>
);

/** Truncated hash/address/id; the full value stays available on hover and via copy. */
export const HashValue = ({ value }: { value: string | null | undefined }) => (
  <span className="font-mono text-xs tabular-nums" title={value ?? undefined}>
    {value ? truncateAddress(value) : '—'}
  </span>
);

export const ExplorerIconLink = ({ href }: { href: string }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    aria-label="View transaction on Stellar Explorer"
    className={cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      'text-muted-foreground hover:text-foreground',
    )}
  >
    <ExternalLink aria-hidden="true" />
  </a>
);
