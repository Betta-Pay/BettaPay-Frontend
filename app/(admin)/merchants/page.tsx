'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, Mail, RefreshCw, Search, ShieldCheck, UserRound } from 'lucide-react';
import { useMerchants } from '@/lib/hooks/useMerchants';
import { adminGet } from '@/lib/admin/client';
import type { AdminMerchant } from '@/lib/admin/types';
import { AdminAccess, AdminState, useAdminAccess, useAdminOnline } from '@/components/admin/AdminAccess';
import { PageHeader, EmptyState } from '@/components/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { STATUS_TONE_BADGE, type StatusTone } from '@/lib/status/palette';

type MerchantFilters = { search: string; status: string; kycStatus: string };

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'pending', label: 'Pending' },
];

const KYC_OPTIONS = [
  { value: 'all', label: 'All KYC states' },
  { value: 'unverified', label: 'Unverified' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

function toneForStatus(status: string): StatusTone {
  const s = status.toLowerCase();
  if (s === 'active' || s === 'approved') return 'ok';
  if (s === 'pending' || s === 'unverified') return 'warn';
  if (s === 'suspended' || s === 'rejected') return 'down';
  return 'neutral';
}

function labelize(value: string) {
  return value ? value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : '—';
}

function StatusPill({ value }: { value: string }) {
  return (
    <Badge variant="outline" className={cn('text-xs font-semibold capitalize', STATUS_TONE_BADGE[toneForStatus(value)])}>
      {labelize(value)}
    </Badge>
  );
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-16 w-full rounded-lg" />
    </div>
  );
}

function MerchantsConsole() {
  const params = useSearchParams();
  const [filters, setFilters] = useState<MerchantFilters>({ search: '', status: '', kycStatus: '' });
  const [selected, setSelected] = useState<string[]>([]);
  const [detailId, setDetailId] = useState<string | null>(params.get('merchantId'));
  const [reviewerId, setReviewerId] = useState('');
  const [confirm, setConfirm] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const allowed = useAdminAccess();
  const online = useAdminOnline();
  const query = useMerchants(filters);
  const detail = useQuery({
    queryKey: ['admin', 'merchant', detailId],
    enabled: allowed && !!detailId,
    queryFn: ({ signal }) =>
      adminGet<{ data: AdminMerchant }>(`/api/admin/merchants/${encodeURIComponent(detailId!)}`, signal),
  });

  function filter<K extends keyof MerchantFilters>(key: K, value: string) {
    setFilters((prev) => ({ ...prev, [key]: value === 'all' ? '' : value }));
    setSelected([]);
  }

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const allVisibleSelected = query.merchants.length > 0 && query.merchants.every((m) => selectedSet.has(m.id));
  const someVisibleSelected = query.merchants.some((m) => selectedSet.has(m.id));

  function toggleAll(checked: boolean) {
    if (!checked) {
      const visible = new Set(query.merchants.map((m) => m.id));
      setSelected((prev) => prev.filter((id) => !visible.has(id)));
      return;
    }
    setSelected((prev) => {
      const next = new Set(prev);
      for (const m of query.merchants) {
        if (next.size >= 100) break;
        next.add(m.id);
      }
      return [...next];
    });
  }

  async function act() {
    if (!confirm) return;
    try {
      const result = await query.action.mutateAsync({
        merchantIds: selected,
        action: confirm,
        ...(confirm === 'assign_reviewer' ? { reviewerId } : {}),
      });
      const failures = result?.results?.filter((r) => !r.success) || [];
      setSelected(failures.map((r) => r.id));
      setConfirm(null);
      setMessage(
        failures.length
          ? `${failures.length} merchant action(s) failed: ${failures
              .map((r) => `${r.id}: ${r.error || 'Unable to apply action'}`)
              .join('; ')}`
          : 'Merchant action completed.',
      );
    } catch {
      /* Mutation error remains visible in the confirmation dialog. */
    }
  }

  const showTable = !query.isLoading && !query.error && online && query.merchants.length > 0;
  const showEmpty = !query.isLoading && !query.error && online && query.merchants.length === 0;

  return (
    <AdminAccess>
      <div className="space-y-6">
        <PageHeader
          preTitle="Operations"
          title="Merchants"
          description="Review merchant accounts, manage status, and assign KYB reviewers."
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/merchants/kyb"
                className="inline-flex h-10 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium hover:bg-muted transition-colors"
              >
                <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" aria-hidden="true" />
                Review KYB queue
              </Link>
              <Button variant="outline" onClick={() => void query.refetch()} disabled={!online || query.isFetching}>
                <RefreshCw className={cn('mr-1.5 h-4 w-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
                Refresh
              </Button>
            </div>
          }
        />

        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Directory</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div className="space-y-1.5">
                <label htmlFor="merchant-search" className="text-xs font-medium text-muted-foreground">
                  Search
                </label>
                <Input
                  id="merchant-search"
                  aria-label="Search merchants"
                  placeholder="Search name or email"
                  value={filters.search}
                  onChange={(e) => filter('search', e.target.value)}
                  leadingIcon={<Search />}
                />
              </div>
              <div className="space-y-1.5">
                <label id="merchant-status-label" className="text-xs font-medium text-muted-foreground">
                  Status
                </label>
                <Select value={filters.status || 'all'} onValueChange={(v) => filter('status', v ?? 'all')}>
                  <SelectTrigger aria-labelledby="merchant-status-label" className="w-full">
                    <SelectValue placeholder="All statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label id="merchant-kyc-label" className="text-xs font-medium text-muted-foreground">
                  KYC status
                </label>
                <Select value={filters.kycStatus || 'all'} onValueChange={(v) => filter('kycStatus', v ?? 'all')}>
                  <SelectTrigger aria-labelledby="merchant-kyc-label" className="w-full">
                    <SelectValue placeholder="All KYC states" />
                  </SelectTrigger>
                  <SelectContent>
                    {KYC_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <AdminState
              loading={query.isLoading}
              error={query.error}
              empty={false}
              retry={() => void query.refetch()}
            />

            {showEmpty && (
              <EmptyState
                variant="card"
                icon={Building2}
                title="No merchants found"
                description="No merchants match the current filters. Try broadening your search."
                action={{ label: 'Clear filters', onClick: () => setFilters({ search: '', status: '', kycStatus: '' }), variant: 'outline' }}
              />
            )}

            {showTable && (
              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <input
                          type="checkbox"
                          aria-label="Select all visible merchants"
                          className="size-4 rounded border-input accent-primary"
                          checked={allVisibleSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someVisibleSelected && !allVisibleSelected;
                          }}
                          onChange={(e) => toggleAll(e.target.checked)}
                          disabled={query.action.isPending}
                        />
                      </TableHead>
                      <TableHead>Merchant</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>KYC</TableHead>
                      <TableHead className="hidden md:table-cell">Last activity</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {query.merchants.map((m) => {
                      const checked = selectedSet.has(m.id);
                      const disableSelect = query.action.isPending || (!checked && selected.length >= 100);
                      return (
                        <TableRow
                          key={m.id}
                          data-state={checked ? 'selected' : undefined}
                          className="cursor-pointer"
                          onClick={() => setDetailId(m.id)}
                        >
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select ${m.businessName}`}
                              className="size-4 rounded border-input accent-primary"
                              disabled={disableSelect}
                              checked={checked}
                              onChange={(e) =>
                                setSelected((prev) =>
                                  e.target.checked ? [...prev, m.id] : prev.filter((id) => id !== m.id),
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="min-w-[220px]">
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                <Building2 className="size-4" aria-hidden="true" />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-foreground truncate">{m.businessName}</p>
                                <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                                  <Mail className="size-3 shrink-0" aria-hidden="true" />
                                  {m.contactEmail}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusPill value={m.status} />
                          </TableCell>
                          <TableCell>
                            <StatusPill value={m.kycStatus} />
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground text-xs whitespace-nowrap">
                            {m.lastActivity ? new Date(m.lastActivity).toLocaleString() : 'No activity'}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            {query.hasNextPage && (
              <div className="flex justify-center pt-1">
                <Button
                  variant="outline"
                  disabled={!online || query.isFetchingNextPage}
                  onClick={() => void query.fetchNextPage()}
                >
                  {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {selected.length > 0 && (
          <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-card/85 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                {selected.length}
              </span>
              <span className="text-sm font-medium">merchant{selected.length === 1 ? '' : 's'} selected</span>
              <span className="text-xs text-muted-foreground hidden sm:inline">Max 100 per action</span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!online || !selected.length || query.action.isPending}
                  onClick={() => {
                    query.action.reset();
                    setConfirm('activate');
                  }}
                >
                  Activate
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={!online || !selected.length || query.action.isPending}
                  onClick={() => {
                    query.action.reset();
                    setConfirm('suspend');
                  }}
                >
                  Suspend
                </Button>
              </div>
              <div className="flex gap-2 sm:border-l sm:border-border sm:pl-2">
                <Input
                  aria-label="KYC reviewer ID"
                  placeholder="Reviewer ID"
                  value={reviewerId}
                  onChange={(e) => setReviewerId(e.target.value)}
                  className="h-9 min-w-0 sm:w-44"
                />
                <Button
                  size="sm"
                  disabled={!online || !selected.length || !reviewerId.trim() || query.action.isPending}
                  onClick={() => {
                    query.action.reset();
                    setConfirm('assign_reviewer');
                  }}
                >
                  Assign reviewer
                </Button>
              </div>
            </div>
          </div>
        )}

        <p role="status" aria-live="polite" className={cn('text-sm', message ? 'text-muted-foreground' : 'sr-only')}>
          {message || 'No merchant action message.'}
        </p>

        <Dialog
          open={!!confirm}
          onOpenChange={(open) => {
            if (!open && !query.action.isPending) setConfirm(null);
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Confirm merchant action</DialogTitle>
              <DialogDescription>
                {confirm === 'suspend'
                  ? 'Suspension prevents selected merchants from accepting new payments.'
                  : confirm === 'activate'
                    ? 'Activate selected merchants so they can resume processing.'
                    : `Assign reviewer ${reviewerId || '—'} to the selected merchants.`}{' '}
                This affects {selected.length} merchant{selected.length === 1 ? '' : 's'}.
              </DialogDescription>
            </DialogHeader>
            {query.action.error && (
              <p role="alert" className="text-sm text-destructive">
                {query.action.error.message}
              </p>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm(null)} disabled={query.action.isPending}>
                Cancel
              </Button>
              <Button
                variant={confirm === 'suspend' ? 'destructive' : 'default'}
                disabled={!online || query.action.isPending}
                onClick={() => void act()}
              >
                {query.action.isPending ? 'Saving…' : 'Confirm'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={!!detailId}
          onOpenChange={(open) => {
            if (!open) setDetailId(null);
          }}
        >
          <DialogContent variant="drawer" className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Merchant details</DialogTitle>
              <DialogDescription>Profile, processing totals, and audit history.</DialogDescription>
            </DialogHeader>

            {detail.isLoading && <DetailSkeleton />}
            {detail.error && (
              <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                <p>{detail.error instanceof Error ? detail.error.message : 'Unable to load merchant details.'}</p>
                <Button variant="outline" size="sm" className="mt-2" onClick={() => void detail.refetch()}>
                  Retry
                </Button>
              </div>
            )}
            {!detail.isLoading && !detail.error && !detail.data && (
              <p className="text-sm text-muted-foreground">No merchant details available.</p>
            )}

            {detail.data && (
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Building2 className="size-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate">{detail.data.data.businessName}</p>
                    <p className="text-sm text-muted-foreground truncate">{detail.data.data.contactEmail}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <StatusPill value={detail.data.data.status} />
                      <StatusPill value={detail.data.data.kycStatus} />
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  {[
                    ['Country', detail.data.data.country || '—'],
                    ['Reviewer', detail.data.data.reviewerId ?? 'Unassigned'],
                    ['Payments', String(detail.data.data.paymentCount ?? 0)],
                    ['Settlements', String(detail.data.data.settlementCount ?? 0)],
                    ['Last activity', detail.data.data.lastActivity ? new Date(detail.data.data.lastActivity).toLocaleString() : 'No activity'],
                  ].map(([k, v]) => (
                    <div key={k} className="space-y-0.5 min-w-0">
                      <dt className="text-xs font-medium text-muted-foreground">{k}</dt>
                      <dd className="font-medium text-foreground break-words">{v}</dd>
                    </div>
                  ))}
                </dl>

                <div className="space-y-2">
                  <h2 className="text-sm font-semibold flex items-center gap-2">
                    <UserRound className="size-4 text-primary" aria-hidden="true" />
                    Audit trail
                  </h2>
                  {!detail.data.data.auditLog?.length && (
                    <p className="text-sm text-muted-foreground rounded-lg border border-dashed p-3">No audit entries.</p>
                  )}
                  <div className="space-y-2">
                    {detail.data.data.auditLog?.map((a) => (
                      <article className="rounded-lg border bg-muted/20 p-3" key={a.id}>
                        <p className="text-sm font-medium text-foreground">{labelize(a.action)}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {a.reviewerEmail || a.actorId || 'System'} · {new Date(a.createdAt).toLocaleString()}
                        </p>
                        {a.note && <p className="mt-1.5 text-xs text-foreground/80">{a.note}</p>}
                      </article>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminAccess>
  );
}

export default function MerchantsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading merchants…</p>}>
      <MerchantsConsole />
    </Suspense>
  );
}
