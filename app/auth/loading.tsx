import { Skeleton } from '@/components/ui';

/**
 * Auth route loading skeleton aligned to the centered 420px AuthLayout card
 * and Login/Register form geometry to minimize layout shift.
 */
export default function AuthLoading() {
  return (
    <div
      role="status"
      aria-label="Loading authentication"
      className="w-full"
    >
      <span className="sr-only">Loading authentication...</span>

      <div aria-hidden="true">
        {/* Heading skeleton matching login/register left-aligned header */}
        <div className="mb-8 space-y-2.5">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>

        {/* Auth form & alternate sign-in buttons */}
        <div className="space-y-3">
          <div className="space-y-3 pt-2">
            {/* Email field */}
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>

            {/* Password field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-16" />
                <Skeleton className="h-3.5 w-28" />
              </div>
              <Skeleton className="h-11 w-full rounded-xl" />
            </div>

            {/* Primary CTA with subtle brand pulse */}
            <Skeleton className="h-11 w-full rounded-xl border border-primary/25 bg-primary/20" />
          </div>

          {/* Secondary passwordless button */}
          <Skeleton className="h-11 w-full rounded-xl" />

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="h-px flex-1 bg-border" />
            <Skeleton className="mx-3 h-3 w-6" />
            <div className="h-px flex-1 bg-border" />
          </div>

          {/* OAuth & Wallet buttons */}
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />

          {/* Register link */}
          <div className="pt-2">
            <Skeleton className="mx-auto h-3.5 w-48" />
          </div>
        </div>

        {/* Benefits block matching login page footer */}
        <div className="mt-10 border-t border-border pt-8">
          <div className="grid gap-5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex items-start gap-3">
                <div className="h-9 w-9 shrink-0 rounded-lg border border-primary/20 bg-primary/10 animate-pulse motion-reduce:animate-none" />
                <div className="flex-1 space-y-1.5 pt-0.5">
                  <Skeleton className="h-3.5 w-36" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="mt-6 h-3.5 w-28" />
        </div>
      </div>
    </div>
  );
}
