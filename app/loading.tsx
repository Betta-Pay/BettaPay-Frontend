import { Card, CardContent, CardHeader, Skeleton } from '@/components/ui';

/**
 * Global route-transition skeleton aligned to BettaPay's topbar + card-grid
 * page geometry so transitions remain calm with minimal layout shift.
 */
export default function RootLoading() {
  return (
    <div
      role="status"
      aria-label="Loading page"
      className="min-h-screen bg-background"
    >
      <span className="sr-only">Loading page...</span>

      {/* Topbar chrome skeleton matching h-16 sticky header */}
      <div
        aria-hidden="true"
        className="h-16 border-b border-border bg-card/90 px-4 sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg border border-primary/25 bg-primary/15 animate-pulse motion-reduce:animate-none" />
            <Skeleton className="h-5 w-24" />
          </div>
          <div className="flex items-center gap-2.5">
            <Skeleton className="hidden sm:block h-9 w-28 rounded-xl" />
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-9 w-9 rounded-full" />
          </div>
        </div>
      </div>

      {/* Main page container matching PageHeader + stat cards + content cards */}
      <div
        aria-hidden="true"
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-20 bg-primary/20" />
            <Skeleton className="h-8 w-52 sm:w-64" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-10 w-36 rounded-xl" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index} className="rounded-xl border-border shadow-card">
              <CardHeader className="flex flex-row items-center justify-between pb-1">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-4 w-4 rounded-md bg-primary/20" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-7 w-28" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <Card className="rounded-2xl border-border shadow-card">
            <CardHeader className="space-y-2 border-b pb-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-muted/20 p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-48 max-w-full" />
                    </div>
                  </div>
                  <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border shadow-card">
            <CardHeader className="space-y-2 border-b pb-4">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3.5 w-48 max-w-full" />
            </CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
