import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

interface TableSkeletonProps {
  rows?: number;
  columns?: number;
  showHeader?: boolean;
  className?: string;
}

function getColumnWidthClass(index: number, total: number): string {
  if (index === 0) return 'w-24 sm:w-28 shrink-0';
  if (index === total - 1) return 'w-16 sm:w-20 shrink-0';
  if (index > 1 && index < total - 1) return 'hidden md:block flex-1 min-w-0';
  return 'flex-1 min-w-0';
}

export function TableSkeleton({
  rows = 6,
  columns = 7,
  showHeader = true,
  className,
}: TableSkeletonProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border bg-card overflow-hidden',
        className
      )}
      role="status"
      aria-busy="true"
      aria-label="Loading table data"
    >
      <span className="sr-only">Loading table data…</span>
      {showHeader && (
        <div className="flex h-11 items-center gap-4 border-b border-border bg-muted/40 px-4">
          {Array.from({ length: columns }).map((_, j) => (
            <Skeleton
              key={j}
              className={cn(
                'h-3.5 rounded-md bg-muted',
                getColumnWidthClass(j, columns)
              )}
            />
          ))}
        </div>
      )}
      <div className="divide-y divide-border/60">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex min-h-[48px] items-center gap-4 px-4 py-3">
            {Array.from({ length: columns }).map((_, j) => (
              <Skeleton
                key={j}
                className={cn(
                  'h-4',
                  j === columns - 1
                    ? 'rounded-full bg-muted/70'
                    : j === 0
                      ? 'rounded-md bg-muted'
                      : 'rounded-md bg-muted/70',
                  getColumnWidthClass(j, columns)
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
