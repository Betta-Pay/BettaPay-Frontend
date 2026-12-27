'use client';
import type { ReactNode } from 'react';
import { Inbox, ShieldAlert, WifiOff } from 'lucide-react';
import { useAuthStore } from '@/lib/store/authStore';
import { useOfflineStore } from '@/lib/store/offlineStore';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorDisplay } from '@/components/shared/ErrorDisplay';
import { STATUS_TONE_BADGE } from '@/lib/status/palette';
import { cn } from '@/lib/utils';

export function useAdminAccess() {
  return useAuthStore(s => s._hasHydrated && s.isAuthenticated && s.role === 'admin');
}

/** Shared loading card, so session checks and data loads look the same. */
function LoadingCard({ label }: { label: string }) {
  return (
    <Card role="status" aria-busy="true" data-slot="admin-loading">
      <CardContent className="space-y-3">
        <span className="sr-only">{label}</span>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </CardContent>
    </Card>
  );
}

/** Icon, title and description on a card, for states that block the content. */
function NoticeCard({ role, icon, tone, title, description }: {
  role: 'alert' | 'status'; icon: ReactNode; tone: 'warn' | 'down'; title: string; description: string;
}) {
  return (
    <Card role={role} data-slot="admin-notice">
      <CardContent className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl border [&_svg]:size-5', STATUS_TONE_BADGE[tone])}
        >
          {icon}
        </span>
        <div className="min-w-0 space-y-1">
          <p className="font-semibold text-foreground">{title}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export function AdminAccess({ children }: { children: ReactNode }) {
  const hydrated = useAuthStore(s => s._hasHydrated);
  const allowed = useAdminAccess();
  if (!hydrated) return <LoadingCard label="Loading session…" />;
  if (!allowed) {
    return (
      <NoticeCard
        role="alert"
        tone="down"
        icon={<ShieldAlert />}
        title="Administrator access required."
        description="Sign in with an administrator account to view this page."
      />
    );
  }
  return <>{children}</>;
}

export function useAdminOnline() {
  return useOfflineStore(s => s.isOnline && s.isApiReachable);
}

export interface AdminStateProps {
  loading: boolean;
  error: unknown;
  empty: boolean;
  retry: () => void;
  /** Replaces the default loading card, e.g. with a table skeleton. */
  loadingFallback?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function AdminState({
  loading, error, empty, retry, loadingFallback,
  emptyTitle = 'No records match these filters.', emptyDescription,
}: AdminStateProps) {
  const online = useAdminOnline();
  if (!online) {
    return (
      <NoticeCard
        role="status"
        tone="warn"
        icon={<WifiOff />}
        title="You’re offline."
        description="Reconnect to load data and make changes."
      />
    );
  }
  if (loading) return <>{loadingFallback ?? <LoadingCard label="Loading…" />}</>;
  if (error) {
    return (
      <ErrorDisplay
        message={error instanceof Error ? error.message : 'Unable to load data.'}
        onRetry={retry}
        retryLabel="Retry"
      />
    );
  }
  if (empty) return <EmptyState variant="card" compact icon={Inbox} title={emptyTitle} description={emptyDescription} />;
  return null;
}
