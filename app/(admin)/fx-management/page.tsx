'use client';

import { useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, CircleHelp, Coins, LineChart, RefreshCcw, ShieldAlert, ShieldCheck, WifiOff, type LucideIcon } from 'lucide-react';
import { AdminAccess, useAdminOnline } from '@/components/admin/AdminAccess';
import { FormField } from '@/components/admin/FormField';
import type { FxRatePoint } from '@/components/charts/FxRateChart';
import { EmptyState, PageHeader } from '@/components/shared';
import {
  Alert, AlertDescription, AlertTitle, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle,
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Skeleton,
} from '@/components/ui';
import { adminPost } from '@/lib/admin/client';
import { useAdminPolling } from '@/lib/hooks/useAdminPolling';
import { useNow } from '@/lib/hooks/useNow';
import type { StatusVariant } from '@/lib/status/palette';
import { cn } from '@/lib/utils';

const FxRateChart = dynamic(() => import('@/components/charts/FxRateChart'), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-lg" role="status" aria-label="Loading chart" />,
});

interface Rate {
  from: string;
  to: string;
  rate: number;
  updatedAt: string;
  source: string;
  deviationPct: number | null;
  staleAfterMs?: number;
  override?: { rate: number; expiresAt: string; reason: string } | null;
}

interface FxHealth {
  circuitBreaker: { state: string; reason?: string; updatedAt: string };
  fallbackEvents: { id: string; from: string; to: string; source: string; reason: string; createdAt: string }[];
}

interface OverrideBody { from: string; to: string; rate: number; expiresAt: string; reason: string }

const MAX_MINUTES = 1440;
const REASON_MAX = 1000;

const formatRate = (rate: number) => rate.toLocaleString(undefined, { maximumSignificantDigits: 10 });
const formatTime = (iso: string) => {
  const time = Date.parse(iso);
  return Number.isFinite(time) ? new Date(time).toLocaleString() : 'Unknown';
};
const activeOverride = (r: Rate, now: number) => (r.override && Date.parse(r.override.expiresAt) > now ? r.override : null);

function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}h ${m}m ${s}s` : m ? `${m}m ${s}s` : `${s}s`;
}

const BREAKER: Record<string, { title: string; variant: StatusVariant; icon: LucideIcon }> = {
  closed: { title: 'Circuit breaker closed', variant: 'success', icon: ShieldCheck },
  half_open: { title: 'Circuit breaker half-open', variant: 'warning', icon: ShieldAlert },
  open: { title: 'Circuit breaker open', variant: 'destructive', icon: ShieldAlert },
};

function BreakerBanner({ breaker }: { breaker: FxHealth['circuitBreaker'] }) {
  const key = breaker.state.trim().toLowerCase().replace(/[\s-]+/g, '_');
  // A state this page does not know is shown verbatim rather than guessed at.
  const { title, variant, icon: Icon } = BREAKER[key] ?? {
    title: `Circuit breaker: ${breaker.state}`, variant: 'neutral' as const, icon: CircleHelp,
  };
  return (
    <Alert variant={variant}>
      <Icon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {breaker.reason && <p>{breaker.reason}</p>}
        <p>Updated {formatTime(breaker.updatedAt)}</p>
      </AlertDescription>
    </Alert>
  );
}

function LoadError({ title, error, retry }: { title: string; error: Error; retry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{error.message}</p>
        <Button variant="outline" size="sm" className="mt-2" onClick={retry}>Retry</Button>
      </AlertDescription>
    </Alert>
  );
}

function RateCard({ rate: r, now, selected, onSelect }: { rate: Rate; now: number; selected: boolean; onSelect: () => void }) {
  const active = activeOverride(r, now);
  const updated = Date.parse(r.updatedAt);
  const stale = !Number.isFinite(updated) || now - updated > (r.staleAfterMs ?? 60000);
  return (
    <Card interactive className={cn('relative', selected && 'border-primary ring-1 ring-primary')}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>
          {/* The button's overlay makes the whole tile clickable. */}
          <button
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
          >
            {r.from}/{r.to}
          </button>
        </CardTitle>
        <div className="flex flex-wrap gap-1.5">
          {active && <Badge variant="warning">Manual override</Badge>}
          {stale && <Badge variant="warning">Stale</Badge>}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {r.override && !active ? (
          <p className="text-sm text-muted-foreground">Override expired. Awaiting the current backend rate.</p>
        ) : (
          <p className="font-mono text-2xl font-bold tabular-nums tracking-tight">{formatRate(active ? active.rate : r.rate)}</p>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-muted-foreground">Deviation</dt>
          <dd className="text-right font-medium tabular-nums">{r.deviationPct == null ? 'Unavailable' : `${r.deviationPct}%`}</dd>
          <dt className="text-muted-foreground">Source</dt>
          <dd className="break-words text-right font-medium">{r.source}</dd>
          <dt className="text-muted-foreground">Updated</dt>
          <dd className="text-right font-medium">{formatTime(r.updatedAt)}</dd>
        </dl>
        {stale && <p className="text-xs text-status-warn">Stale rate. Review before use.</p>}
        {active && (
          <div className="rounded-lg border border-status-warn-border bg-status-warn-bg px-3 py-2 text-xs text-status-warn">
            <p className="font-semibold tabular-nums">Expires in {formatCountdown(Date.parse(active.expiresAt) - now)}</p>
            <p className="break-words">{active.reason}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function FxManagementBoard() {
  const [pair, setPair] = useState('USDC/NGN');
  const [rate, setRate] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const [from, to] = pair.split('/');

  const now = useNow(1000);
  const online = useAdminOnline();
  const client = useQueryClient();
  const board = useAdminPolling<{ rates: Rate[] }>(['admin', 'fx', 'rates'], '/api/admin/fx/rates');
  const health = useAdminPolling<FxHealth>(['admin', 'fx', 'health'], '/api/admin/fx/health');
  const history = useAdminPolling<{ data: FxRatePoint[] }>(['admin', 'fx', 'history', pair], `/api/admin/fx/history?${new URLSearchParams({ from, to })}`);
  const refreshing = board.isFetching || health.isFetching || history.isFetching;

  const override = useMutation({
    mutationFn: (body: OverrideBody) => adminPost('/api/admin/fx/overrides', body),
    onSuccess: async (_data, body) => {
      await client.invalidateQueries({ queryKey: ['admin', 'fx'] });
      setConfirm(false);
      setRate('');
      setReason('');
      setSubmitted(false);
      setMessage(`${body.from}/${body.to} override saved. The backend expires it automatically.`);
    },
  });

  // Refresh the board at the earliest active override expiry as well as polling.
  useEffect(() => {
    const expiries = board.data?.rates.flatMap(r => r.override ? [Date.parse(r.override.expiresAt)] : []).filter(t => t > Date.now()) || [];
    if (!expiries.length) return;
    const timer = setTimeout(() => { void client.invalidateQueries({ queryKey: ['admin', 'fx'] }); }, Math.min(...expiries) - Date.now() + 50);
    return () => clearTimeout(timer);
  }, [board.data, client]);

  const rates = board.data?.rates ?? [];
  const current = rates.find(r => `${r.from}/${r.to}` === pair);
  const currentRate = current ? activeOverride(current, now)?.rate ?? current.rate : null;
  const changePct = currentRate ? ((Number(rate) - currentRate) / currentRate) * 100 : null;

  const errors = {
    rate: Number.isFinite(Number(rate)) && Number(rate) > 0 ? undefined : 'Enter a rate greater than zero.',
    minutes: Number.isInteger(Number(minutes)) && Number(minutes) >= 1 && Number(minutes) <= MAX_MINUTES
      ? undefined : `Enter a whole number of minutes from 1 to ${MAX_MINUTES}.`,
    reason: reason.trim() ? undefined : 'Give a reason for the audit log.',
  };
  const valid = !errors.rate && !errors.minutes && !errors.reason;
  const shown: Partial<typeof errors> = submitted ? errors : {};

  const selectPair = (next: string) => {
    if (next === pair) return;
    setPair(next);
    // A rate typed for one pair must never be applied to another.
    setRate('');
    setSubmitted(false);
    setMessage('');
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        preTitle="Platform"
        title="FX management"
        description="Monitor live rates and the rate circuit breaker, and set time-limited manual overrides."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={!online || refreshing}
            onClick={() => { void board.refetch(); void health.refetch(); void history.refetch(); }}
          >
            <RefreshCcw className={cn(refreshing && 'animate-spin motion-reduce:animate-none')} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {!online && (
        <Alert variant="warning">
          <WifiOff aria-hidden="true" />
          <AlertTitle>You’re offline</AlertTitle>
          <AlertDescription>Reconnect to load data and make changes.</AlertDescription>
        </Alert>
      )}

      {health.error && <LoadError title="Couldn’t load circuit breaker status" error={health.error} retry={() => void health.refetch()} />}
      {health.isLoading && <Skeleton className="h-20 w-full rounded-xl" role="status" aria-label="Loading circuit breaker" />}
      {health.data && <BreakerBanner breaker={health.data.circuitBreaker} />}

      <section aria-labelledby="fx-rates" className="space-y-3">
        <h2 id="fx-rates" className="text-lg font-semibold">Rates</h2>
        {board.error && <LoadError title="Couldn’t load rates" error={board.error} retry={() => void board.refetch()} />}
        {board.isLoading && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading rates">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}
          </div>
        )}
        {board.data && rates.length === 0 && (
          <EmptyState variant="card" icon={Coins} title="No rates available" description="Rates will appear here once the backend publishes them." />
        )}
        {rates.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rates.map(r => {
              const key = `${r.from}/${r.to}`;
              return <RateCard key={key} rate={r} now={now} selected={key === pair} onSelect={() => selectPair(key)} />;
            })}
          </div>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{pair} history</CardTitle>
          <CardDescription>Select a rate above to switch pairs.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {history.error && <LoadError title="Couldn’t load rate history" error={history.error} retry={() => void history.refetch()} />}
          {history.isLoading && <Skeleton className="h-72 w-full rounded-lg" role="status" aria-label="Loading rate history" />}
          {history.data && (history.data.data.length > 0
            ? <FxRateChart data={history.data.data} pairLabel={pair} currency={to} />
            : <EmptyState compact icon={LineChart} title="No history for this pair" />)}
        </CardContent>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Manual override for {pair}</CardTitle>
            <CardDescription>Replaces the live rate used for payment pricing until it expires.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              noValidate
              className="space-y-4"
              onSubmit={e => {
                e.preventDefault();
                override.reset();
                setMessage('');
                setSubmitted(true);
                if (valid) setConfirm(true);
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="fx-rate" label="Rate" required error={shown.rate} hint={currentRate == null ? undefined : `Current: ${formatRate(currentRate)}`}>
                  {control => <Input {...control} numeric type="number" inputMode="decimal" step="any" min="0" value={rate} onChange={e => setRate(e.target.value)} />}
                </FormField>
                <FormField id="fx-minutes" label="Expires after (minutes)" required error={shown.minutes} hint={`Maximum ${MAX_MINUTES} (24 hours)`}>
                  {control => <Input {...control} numeric type="number" inputMode="numeric" step="1" min="1" max={MAX_MINUTES} value={minutes} onChange={e => setMinutes(e.target.value)} />}
                </FormField>
              </div>
              <FormField id="fx-reason" label="Reason" required error={shown.reason} hint="Recorded in the audit log.">
                {control => (
                  <textarea
                    {...control}
                    rows={3}
                    maxLength={REASON_MAX}
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-[color-mix(in_srgb,var(--ring)_25%,transparent)] aria-invalid:border-destructive md:text-sm dark:bg-card"
                  />
                )}
              </FormField>
              <Button type="submit" disabled={!online || override.isPending}>Review override</Button>
              {message && (
                <Alert variant="success">
                  <CheckCircle2 aria-hidden="true" />
                  <AlertDescription>{message}</AlertDescription>
                </Alert>
              )}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fallback source events</CardTitle>
            <CardDescription>Times a rate came from a fallback source.</CardDescription>
          </CardHeader>
          <CardContent>
            {health.isLoading && <Skeleton className="h-24 w-full rounded-lg" />}
            {health.data?.fallbackEvents.length === 0 && <p className="text-sm text-muted-foreground">No fallback events.</p>}
            {!!health.data?.fallbackEvents.length && (
              <ul className="max-h-80 divide-y divide-border overflow-y-auto">
                {health.data.fallbackEvents.map(e => (
                  <li key={e.id} className="space-y-1 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{e.from}/{e.to}</span>
                      <Badge variant="neutral">{e.source}</Badge>
                      <time dateTime={e.createdAt} className="ml-auto text-xs text-muted-foreground">{formatTime(e.createdAt)}</time>
                    </div>
                    <p className="break-words text-sm text-muted-foreground">{e.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirm} onOpenChange={open => { if (!override.isPending) setConfirm(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm rate override</DialogTitle>
            <DialogDescription>This changes payment pricing for {pair} as soon as you apply it.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y divide-border rounded-lg border border-border text-sm">
            <SummaryRow label="Pair">{pair}</SummaryRow>
            {currentRate != null && <SummaryRow label="Current rate">{formatRate(currentRate)}</SummaryRow>}
            <SummaryRow label="New rate">{formatRate(Number(rate))}</SummaryRow>
            {changePct != null && <SummaryRow label="Change">{changePct > 0 ? '+' : ''}{changePct.toFixed(2)}%</SummaryRow>}
            <SummaryRow label="Expires after">{minutes} minutes</SummaryRow>
            <SummaryRow label="Reason">{reason.trim()}</SummaryRow>
          </dl>
          {override.error && (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" />
              <AlertTitle>Couldn’t apply the override</AlertTitle>
              <AlertDescription>{override.error.message}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={override.isPending} onClick={() => setConfirm(false)}>Cancel</Button>
            <Button
              type="button"
              disabled={!online || override.isPending || !valid}
              onClick={() => override.mutate({
                from, to, rate: Number(rate),
                expiresAt: new Date(Date.now() + Number(minutes) * 60000).toISOString(),
                reason: reason.trim(),
              })}
            >
              {override.isPending ? 'Saving…' : 'Apply override'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function FxManagementPage() {
  return (
    <AdminAccess>
      <FxManagementBoard />
    </AdminAccess>
  );
}
