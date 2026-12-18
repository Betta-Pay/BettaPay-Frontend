import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

interface CardGridSkeletonProps {
  cards?: number;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}

const COLUMN_CLASSES: Record<NonNullable<CardGridSkeletonProps['columns']>, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
};

export function CardGridSkeleton({
  cards = 6,
  columns = 3,
  className,
}: CardGridSkeletonProps) {
  return (
    <div
      className={cn('grid gap-4', COLUMN_CLASSES[columns], className)}
      role="status"
      aria-busy="true"
      aria-label="Loading card data"
    >
      <span className="sr-only">Loading card data…</span>
      {Array.from({ length: cards }).map((_, i) => (
        <div
          key={i}
          className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-card"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4 max-w-full rounded-md bg-muted" />
              <Skeleton className="h-3.5 w-1/2 max-w-full rounded-md bg-muted/70" />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Skeleton className="h-9 w-9 rounded-lg bg-muted/70" />
              <Skeleton className="h-9 w-9 rounded-lg bg-muted/70" />
            </div>
          </div>
          <div className="flex items-center gap-2 pt-1">
            <Skeleton className="h-9 flex-1 rounded-lg bg-muted/70" />
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg bg-muted" />
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
