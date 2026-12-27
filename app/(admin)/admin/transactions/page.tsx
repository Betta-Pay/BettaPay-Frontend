'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useAdminTransactions, type AdminTransaction } from '@/lib/hooks/useAdminTransactions';
import { TransactionDrawer } from '@/components/transactions/TransactionDrawer';
import { AdminAccess, AdminState, useAdminOnline } from '@/components/admin/AdminAccess';
import { CurrencyDisplay, PageHeader, StatusBadge } from '@/components/shared';
import { TableSkeleton } from '@/components/skeletons/TableSkeleton';
import {
  Badge, Button, Card, CardContent, Input, Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
  Skeleton, Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui';
import { formatDate } from '@/lib/utils/format';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useDebounceValue } from 'usehooks-ts';

const TEXT_FILTERS = ['merchantId', 'status', 'asset', 'batchId'] as const;
type TextFilter = (typeof TEXT_FILTERS)[number];
type TextDrafts = Record<TextFilter, string>;
const EMPTY_DRAFTS: TextDrafts = { merchantId: '', status: '', asset: '', batchId: '' };
const FILTER_DEBOUNCE_MS = 300;
const FILTER_LABELS: Record<TextFilter, string> = {
  merchantId: 'Merchant ID', status: 'Status', asset: 'Asset', batchId: 'Settlement batch',
};
const REFRESH_OPTIONS = [
  { value: '0', label: 'Paused' },
  { value: '15000', label: '15 seconds' },
  { value: '30000', label: '30 seconds' },
  { value: '60000', label: '1 minute' },
];
const ROW_HEIGHT = 56;
const SKELETON_ROWS = 8;
const COLUMN_WIDTHS: Record<string, string> = {
  id: 'w-[200px]', kind: 'w-[120px]', merchantId: 'w-[150px]', status: 'w-[135px]',
  asset: 'w-[85px]', amountUsdc: 'w-[150px]', createdAt: 'w-[180px]',
};
function draftsFromParams(params: { get(key: string): string | null }): TextDrafts {
  return {
    merchantId: params.get('merchantId') || '', status: params.get('status') || '',
    asset: params.get('asset') || '', batchId: params.get('batchId') || '',
  };
}

const columns: ColumnDef<AdminTransaction>[] = [
  { accessorKey: 'id', header: 'Transaction', enableSorting: false },
  { accessorKey: 'kind', header: 'Kind', enableSorting: false,
    cell: c => <Badge variant={c.getValue<string>() === 'settlement' ? 'info' : 'neutral'} className="capitalize">{c.getValue<string>()}</Badge> },
  { accessorKey: 'merchantId', header: 'Merchant',
    cell: c => <span className="font-mono text-xs" title={c.getValue<string>()}>{c.getValue<string>()}</span> },
  { accessorKey: 'status', header: 'Status', cell: c => <StatusBadge status={c.getValue<string>()} className="capitalize" /> },
  { accessorKey: 'asset', header: 'Asset' },
  { accessorKey: 'amountUsdc', header: 'Amount (USDC)', cell: c => <CurrencyDisplay amount={c.getValue<number>()} currency="USDC" /> },
  { accessorKey: 'createdAt', header: 'Date', cell: c => formatDate(c.getValue<string>()) },
];

function SortIcon({ direction }: { direction: false | 'asc' | 'desc' }) {
  const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
  return <Icon className={cn('size-3.5', !direction && 'opacity-40')} aria-hidden="true" />;
}

function Ledger() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const online = useAdminOnline();
  const [selected, setSelected] = useState<AdminTransaction | null>(null);
  const [pollMs, setPollMs] = useState(15000);
  const [drafts, setDrafts] = useState<TextDrafts>(() => draftsFromParams(params));
  const [debouncedMerchantId] = useDebounceValue(drafts.merchantId, FILTER_DEBOUNCE_MS);
  const [debouncedStatus] = useDebounceValue(drafts.status, FILTER_DEBOUNCE_MS);
  const [debouncedAsset] = useDebounceValue(drafts.asset, FILTER_DEBOUNCE_MS);
  const [debouncedBatchId] = useDebounceValue(drafts.batchId, FILTER_DEBOUNCE_MS);
  // Latest query string the URL should hold. Mutations compose on this rather than on `params`,
  // which can still describe a router.replace that has not committed yet.
  const intendedUrl = useRef(params.toString());
  // Query strings we asked the router to apply that have not echoed back via useSearchParams.
  const pendingWrites = useRef<string[]>([]);
  // Last settled debounced values, so one field's commit never rewrites a sibling's older value.
  const settledDrafts = useRef<TextDrafts | null>(null);
  const filters = useMemo(() => {
    const values: Record<string, string> = {};
    for (const key of ['status', 'asset', 'merchantId', 'from', 'to', 'batchId', 'sort', 'order']) {
      const value = params.get(key); if (value) values[key] = value;
    }
    return values;
  }, [params]);
  const query = useAdminTransactions(filters, pollMs);
  function replaceParams(next: URLSearchParams) {
    const search = next.toString();
    if (search === intendedUrl.current) return;
    intendedUrl.current = search;
    if (search !== params.toString() && pendingWrites.current[pendingWrites.current.length - 1] !== search) pendingWrites.current.push(search);
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }
  function update(values: Record<string, string>) {
    const next = new URLSearchParams(intendedUrl.current);
    Object.entries(values).forEach(([k, v]) => { if (v) next.set(k, v); else next.delete(k); });
    replaceParams(next);
  }
  function clearFilters() {
    setDrafts({ ...EMPTY_DRAFTS });
    replaceParams(new URLSearchParams());
  }
  const paramsString = params.toString();
  useEffect(() => {
    // External navigation (back/forward, shared links) is authoritative. Writes we made that have
    // not echoed back yet are our own; ignore them so drafts keep newer keystrokes.
    const echo = pendingWrites.current.indexOf(paramsString);
    if (echo !== -1) { pendingWrites.current.splice(0, echo + 1); return; }
    pendingWrites.current = [];
    intendedUrl.current = paramsString;
    setDrafts(draftsFromParams(new URLSearchParams(paramsString)));
  }, [paramsString]);
  useEffect(() => {
    // Commit only the text filters that just settled; sort, dates and every other param are kept.
    const next = new URLSearchParams(intendedUrl.current);
    const debounced: TextDrafts = { merchantId: debouncedMerchantId, status: debouncedStatus, asset: debouncedAsset, batchId: debouncedBatchId };
    const settled = settledDrafts.current;
    settledDrafts.current = debounced;
    if (!settled) return;
    let changed = false;
    for (const key of TEXT_FILTERS) {
      if (settled[key] === debounced[key]) continue;
      const value = debounced[key];
      if (value) { if (next.get(key) !== value) { next.set(key, value); changed = true; } }
      else if (next.has(key)) { next.delete(key); changed = true; }
    }
    if (changed) replaceParams(next);
    // Only settled debounced values trigger this write; the URL is read from `intendedUrl`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedMerchantId, debouncedStatus, debouncedAsset, debouncedBatchId]);
  const sorting: SortingState = [{ id: filters.sort || 'createdAt', desc: filters.order !== 'asc' }];
  const table = useReactTable({ data: query.transactions, columns, getRowId: row => row.id,
    getCoreRowModel: getCoreRowModel(), manualSorting: true, state: { sorting },
    onSortingChange: updater => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      update({ sort: next[0]?.id || 'createdAt', order: next[0]?.desc === false ? 'asc' : 'desc' });
    },
  });
  const tableRef = useRef<HTMLTableElement>(null);
  const rows = table.getRowModel().rows;
  // The Table primitive wraps the <table> in its own scroll container.
  const virtual = useVirtualizer({ count: rows.length, getScrollElement: () => tableRef.current?.parentElement ?? null, estimateSize: () => ROW_HEIGHT, overscan: 10, getItemKey: i => rows[i].id });
  const items = virtual.getVirtualItems();
  const last = items[items.length - 1];
  // Spacer rows stand in for the rows outside the viewport, which keeps native table semantics.
  const spaceBefore = items[0]?.start ?? 0;
  const spaceAfter = last ? Math.max(0, virtual.getTotalSize() - last.start - last.size) : 0;
  const hasFilters = Object.keys(filters).length > 0 || Object.values(drafts).some(Boolean);

  return (
    <AdminAccess>
      <div className="space-y-5">
        <PageHeader
          eyebrow="Ledger"
          title="Platform transactions"
          description="Every payment and settlement across the platform."
        />

        <Card>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TEXT_FILTERS.map(key => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`filter-${key}`}>{FILTER_LABELS[key]}</Label>
                <Input id={`filter-${key}`} value={drafts[key]} onChange={e => setDrafts(d => ({ ...d, [key]: e.target.value }))} />
              </div>
            ))}
            {(['from', 'to'] as const).map(key => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`filter-${key}`}>{key === 'from' ? 'From (UTC)' : 'Through (UTC)'}</Label>
                <Input
                  id={`filter-${key}`}
                  type="date"
                  value={filters[key]?.slice(0, 10) || ''}
                  onChange={e => update({ [key]: e.target.value ? `${e.target.value}T${key === 'from' ? '00:00:00.000' : '23:59:59.999'}Z` : '' })}
                />
              </div>
            ))}
            <div className="space-y-1.5">
              <Label htmlFor="refresh-interval">Refresh interval</Label>
              <Select items={REFRESH_OPTIONS} value={String(pollMs)} onValueChange={value => value && setPollMs(Number(value))}>
                <SelectTrigger id="refresh-interval" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REFRESH_OPTIONS.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="outline" className="w-full" disabled={!hasFilters} onClick={clearFilters}>Clear filters</Button>
            </div>
          </CardContent>
        </Card>

        {/* The table shows its own skeleton rows, so the header keeps focus while a new sort loads. */}
        <AdminState
          loading={false}
          error={query.error}
          empty={!query.isLoading && !rows.length}
          retry={() => void query.refetch()}
          emptyTitle={hasFilters ? 'No records match these filters.' : 'No transactions yet.'}
        />

        {(query.isLoading || rows.length > 0) && (
          <Card className="py-0">
            {query.isLoading && <span role="status" className="sr-only">Loading transactions…</span>}
            <Table
              ref={tableRef}
              aria-label="Platform ledger"
              aria-rowcount={rows.length + 1}
              aria-busy={query.isLoading}
              className="min-w-[1020px] table-fixed"
              containerClassName="max-h-[600px] overflow-auto"
            >
              <TableHeader>
                {table.getHeaderGroups().map(group => (
                  <TableRow key={group.id} aria-rowindex={1}>
                    {group.headers.map(h => {
                      const sorted = h.column.getIsSorted();
                      const numeric = h.column.id === 'amountUsdc';
                      const label = flexRender(h.column.columnDef.header, h.getContext());
                      return (
                        <TableHead
                          key={h.id}
                          scope="col"
                          numeric={numeric}
                          className={COLUMN_WIDTHS[h.column.id]}
                          aria-sort={!h.column.getCanSort() ? undefined : sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                        >
                          {h.column.getCanSort() ? (
                            <button
                              type="button"
                              className="inline-flex min-h-11 items-center gap-1 rounded-md hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                              onClick={h.column.getToggleSortingHandler()}
                            >
                              {label}
                              <SortIcon direction={sorted} />
                            </button>
                          ) : label}
                        </TableHead>
                      );
                    })}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {query.isLoading && Array.from({ length: SKELETON_ROWS }, (_, i) => (
                  <TableRow key={i} aria-hidden="true" style={{ height: ROW_HEIGHT }}>
                    {columns.map((_column, j) => <TableCell key={j}><Skeleton className="h-4 w-4/5" /></TableCell>)}
                  </TableRow>
                ))}
                {spaceBefore > 0 && <tr aria-hidden="true"><td colSpan={columns.length} style={{ height: spaceBefore }} className="p-0" /></tr>}
                {items.map(item => {
                  const row = rows[item.index];
                  return (
                    <TableRow
                      key={row.id}
                      aria-rowindex={item.index + 2}
                      data-state={selected?.id === row.id ? 'selected' : undefined}
                      className="cursor-pointer"
                      style={{ height: ROW_HEIGHT }}
                      onClick={() => setSelected(row.original)}
                    >
                      {row.getVisibleCells().map(cell => (
                        <TableCell key={cell.id} numeric={cell.column.id === 'amountUsdc'} className="truncate py-0">
                          {cell.column.id === 'id' ? (
                            // The click bubbles to the row, which opens the drawer.
                            <button
                              type="button"
                              title={row.original.id}
                              className="max-w-full truncate rounded font-mono text-xs font-medium underline decoration-primary underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                            >
                              {row.original.id}
                            </button>
                          ) : flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
                {spaceAfter > 0 && <tr aria-hidden="true"><td colSpan={columns.length} style={{ height: spaceAfter }} className="p-0" /></tr>}
              </TableBody>
            </Table>
          </Card>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{rows.length} loaded. Automatic refresh pauses while this tab is hidden.</p>
          {query.hasNextPage && (
            <Button variant="outline" disabled={!online || query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
              {query.isFetchingNextPage ? 'Loading…' : 'Load more transactions'}
            </Button>
          )}
        </div>
        <TransactionDrawer settlementBatchHref={selected?.settlementBatch ? `/admin/transactions?batchId=${encodeURIComponent(selected.settlementBatch.id)}` : undefined} transaction={selected} isOpen={!!selected} onClose={() => setSelected(null)} />
      </div>
    </AdminAccess>
  );
}

function LedgerFallback() {
  return (
    <div className="space-y-5">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-44 w-full rounded-xl" />
      <TableSkeleton rows={SKELETON_ROWS} columns={columns.length} />
    </div>
  );
}

export default function AdminTransactionsPage() {
  return <Suspense fallback={<LedgerFallback />}><Ledger /></Suspense>;
}
