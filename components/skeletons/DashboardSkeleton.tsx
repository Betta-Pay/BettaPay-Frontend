import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';

interface DashboardSkeletonProps {
  className?: string;
}

export function DashboardSkeleton({ className }: DashboardSkeletonProps) {
  return (
    <div
      className={cn('space-y-8 pb-8', className)}
      role="status"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      <span className="sr-only">Loading dashboard…</span>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <Skeleton className="h-4 w-24 max-w-full rounded-md bg-muted/70" />
          <Skeleton className="h-8 w-64 max-w-full rounded-md bg-muted" />
          <Skeleton className="h-4 w-48 max-w-full rounded-md bg-muted/70" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-10 w-36 rounded-xl bg-muted/70" />
          <Skeleton className="h-10 w-44 rounded-xl bg-muted" />
        </div>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-card space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3 w-20 sm:w-24 max-w-full rounded-md bg-muted/70" />
              <Skeleton className="size-9 shrink-0 rounded-lg bg-muted/70" />
            </div>
            <Skeleton className="h-7 w-24 sm:w-28 max-w-full rounded-md bg-muted" />
            <Skeleton className="h-5 w-20 sm:w-24 max-w-full rounded-full bg-muted/70" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-7">
        <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-36 max-w-full rounded-md bg-muted" />
              <Skeleton className="h-3 w-52 max-w-full rounded-md bg-muted/70" />
            </div>
            <Skeleton className="h-9 w-28 shrink-0 rounded-lg bg-muted/70" />
          </div>
          <Skeleton className="h-[260px] w-full rounded-lg bg-muted/70" />
          <div className="flex items-center gap-6 pt-4 border-t border-border">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-16 rounded-md bg-muted/70" />
              <Skeleton className="h-4 w-24 rounded-md bg-muted" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-16 rounded-md bg-muted/70" />
              <Skeleton className="h-4 w-20 rounded-md bg-muted" />
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-5">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-32 max-w-full rounded-md bg-muted" />
            <Skeleton className="h-6 w-16 shrink-0 rounded-lg bg-muted/70" />
          </div>
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-xl bg-muted/70" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-36 max-w-full rounded-md bg-muted" />
                  <Skeleton className="h-3 w-24 max-w-full rounded-md bg-muted/70" />
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Skeleton className="h-3.5 w-14 rounded-md bg-muted" />
                  <Skeleton className="h-4 w-16 rounded-full bg-muted/70" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-7">
        <div className="lg:col-span-3 rounded-xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-4">
          <Skeleton className="h-4 w-28 max-w-full rounded-md bg-muted" />
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4"
              >
                <Skeleton className="size-5 rounded-md bg-muted" />
                <Skeleton className="h-3 w-20 max-w-full rounded-md bg-muted/70" />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-border bg-card p-4 sm:p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-44 max-w-full rounded-md bg-muted" />
            <Skeleton className="h-6 w-16 shrink-0 rounded-lg bg-muted/70" />
          </div>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-4 rounded-xl border border-border p-3"
              >
                <Skeleton className="size-10 shrink-0 rounded-xl bg-muted/70" />
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-28 max-w-full rounded-md bg-muted" />
                  <Skeleton className="h-3 w-40 max-w-full rounded-md bg-muted/70" />
                </div>
                <Skeleton className="h-4 w-16 shrink-0 rounded-md bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
