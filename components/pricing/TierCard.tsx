import Link from 'next/link';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface TierCardProps {
  name: string;
  tagline: string;
  transactionFee: string;
  monthlyMinimum: string;
  volumeIncluded: string;
  features: string[];
  cta: { label: string; href: string };
  highlighted?: boolean;
}

export function TierCard({
  name,
  tagline,
  transactionFee,
  monthlyMinimum,
  volumeIncluded,
  features,
  cta,
  highlighted = false,
}: TierCardProps) {
  return (
    <div
      className={cn(
        'relative flex h-full flex-col rounded-2xl p-8 transition-all duration-200',
        highlighted
          ? 'border-2 border-primary bg-gradient-to-b from-primary/[0.05] via-card to-card shadow-lg shadow-primary/15'
          : 'border border-border bg-card hover:border-primary/40 hover:shadow-md hover:shadow-black/[0.04]'
      )}
    >
      {highlighted && (
        <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-950 shadow-sm ring-4 ring-card">
          Most Popular
        </span>
      )}

      <h3 className="text-lg font-semibold text-foreground">{name}</h3>
      <p className="text-sm text-muted-foreground mt-1">{tagline}</p>

      <div className="mt-6">
        <p className="text-3xl font-bold tracking-tight text-foreground">{transactionFee}</p>
        <p className="text-xs text-muted-foreground mt-1">per transaction</p>
      </div>

      <div className="mt-4 space-y-1 text-xs text-muted-foreground">
        <p>{monthlyMinimum}</p>
        <p>Volume: {volumeIncluded}</p>
      </div>

      <ul className="mt-6 space-y-3.5 flex-1">
        {features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-sm text-foreground">
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full',
                highlighted ? 'bg-primary/20' : 'bg-primary/10'
              )}
            >
              <Check className="h-3 w-3 text-amber-700 dark:text-primary" strokeWidth={3} />
            </span>
            <span className="leading-relaxed">{feature}</span>
          </li>
        ))}
      </ul>

      <Link href={cta.href} className="mt-8 block">
        <Button
          className={cn(
            'h-11 w-full rounded-xl font-semibold',
            highlighted
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/20 hover:bg-primary/90'
              : 'border border-border bg-muted text-foreground hover:bg-muted/80'
          )}
        >
          {cta.label}
        </Button>
      </Link>
    </div>
  );
}
