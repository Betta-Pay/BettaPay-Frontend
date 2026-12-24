'use client';

import { useState } from 'react';
import { AlertTriangle, Clock3, Laptop, MapPin, ShieldCheck, Smartphone } from 'lucide-react';
import { useAuthSessions } from '@/lib/api/hooks';
import { useNotify } from '@/lib/hooks/useNotify';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@/components/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { SettingsBackLink } from '@/components/settings/SettingsBackLink';
import type { AuthSession } from '@/lib/types';

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function SessionRow({
  session,
  onRevoke,
}: {
  session: AuthSession;
  onRevoke: (session: AuthSession) => void;
}) {
  const isRevoked = session.status === 'revoked';
  const isExpired = session.status === 'expired';
  const DeviceIcon = /iphone|ipad|android|mobile/i.test(session.device) ? Smartphone : Laptop;

  return (
    <li className="flex flex-col gap-4 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <DeviceIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="break-words text-sm font-semibold text-foreground">{session.device}</p>
            {session.isCurrent && <Badge variant="success">This device</Badge>}
            {(isRevoked || isExpired) && (
              <Badge variant={isRevoked ? 'error' : 'neutral'}>
                {isRevoked ? 'Revoked' : 'Expired'}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 break-all">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {session.ipAddress}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock3 className="size-3.5 shrink-0" aria-hidden="true" /> Last active {formatDate(session.lastActivityAt)}
            </span>
            <span>Expires {formatDate(session.expiresAt)}</span>
            {session.revokedAt && <span>Revoked {formatDate(session.revokedAt)}</span>}
          </div>
        </div>
      </div>

      {!session.isCurrent && !isRevoked && !isExpired && (
        <Button
          variant="destructive"
          onClick={() => onRevoke(session)}
          className="w-full sm:w-auto"
        >
          Revoke session
        </Button>
      )}
    </li>
  );
}

export default function SessionsPage() {
  const { data, isLoading, error, revokeSession, isRevoking } = useAuthSessions();
  const notify = useNotify();
  const [sessionToRevoke, setSessionToRevoke] = useState<AuthSession | null>(null);

  const handleRevoke = async () => {
    if (!sessionToRevoke) return;

    try {
      await revokeSession(sessionToRevoke.id);
      notify.success('Session revoked');
      setSessionToRevoke(null);
    } catch {
      notify.error('Failed to revoke session');
    }
  };

  return (
    <div className="space-y-8 pb-8">
      <PageHeader
        breadcrumb={<SettingsBackLink />}
        eyebrow="Account"
        title="Sessions"
        description="Review where your account is signed in and remove access from devices you do not recognize."
      />

      {error && (
        <Alert variant="error">
          <AlertTriangle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription>These devices currently have access to your account.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div role="status" aria-label="Loading sessions" className="space-y-3">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : data.active.length === 0 ? (
            <EmptyState compact icon={ShieldCheck} title="No active sessions found." />
          ) : (
            <ul className="space-y-3">
              {data.active.map((session) => (
                <SessionRow key={session.id} session={session} onRevoke={setSessionToRevoke} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session history</CardTitle>
          <CardDescription>Revoked and expired sessions are kept here for review.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.history.length === 0 ? (
            <EmptyState compact icon={Clock3} title="No revoked or expired sessions." />
          ) : (
            <ul className="space-y-3">
              {data.history.map((session) => (
                <SessionRow key={session.id} session={session} onRevoke={setSessionToRevoke} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(sessionToRevoke)} onOpenChange={(open) => !open && setSessionToRevoke(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke this session?</DialogTitle>
            <DialogDescription>
              {sessionToRevoke?.device} will be signed out immediately and will need to authenticate again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSessionToRevoke(null)} disabled={isRevoking}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleRevoke} disabled={isRevoking}>
              {isRevoking ? 'Revoking...' : 'Revoke session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
