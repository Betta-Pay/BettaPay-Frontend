import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function EnterpriseCTA() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] via-card to-card px-6 py-12 text-center shadow-sm sm:px-10 lg:px-14 lg:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-primary/[0.07] blur-3xl"
      />

      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-foreground">
          <Sparkles className="h-3.5 w-3.5 text-amber-700 dark:text-primary" aria-hidden="true" />
          Enterprise
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-foreground lg:text-3xl">
          Need something different?
        </h2>
        <p className="mx-auto mt-3 max-w-xl leading-relaxed text-muted-foreground">
          High-volume platforms get custom fee structures, instant settlement, dedicated support,
          and contractual SLAs. Talk to our sales team about a plan built around your business.
        </p>
        <Link href="/contact?subject=enterprise-pricing" className="mt-8 inline-block">
          <Button className="h-12 rounded-xl bg-primary px-8 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/20 hover:bg-primary/90">
            Contact Sales
            <ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
