"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ChevronLeft, ChevronRight, PackageCheck, RefreshCcw, X } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { EmptyState } from "@/components/shared";
import { PageHeader } from "@/components/shared/PageHeader";
import { FilterSelect } from "@/components/admin/FilterSelect";
import { BatchStatusBadge } from "@/components/admin/batches/BatchStatusBadge";
import { BatchDetailDialog } from "@/components/admin/batches/BatchDetailDialog";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/batches/derive";
import { useEnabledAssets } from "@/lib/assets/hooks";
import { FALLBACK_ASSETS, fetchBatches } from "@/lib/batches/fetchBatches";

const STATUSES = [
  { value: "created", label: "Created" },
  { value: "processing", label: "Processing" },
  { value: "completed", label: "Completed" },
  { value: "completed_with_failures", label: "Completed with failures" },
  { value: "failed", label: "Failed" },
];

function BatchesView() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const openId = search.get("batch");

  const [asset, setAsset] = useState("");
  const [status, setStatus] = useState("");
  // Cursor stack: the last entry is the current page's cursor.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const cursor = cursors[cursors.length - 1];

  const enabledAssets = useEnabledAssets();
  const assetOptions = useMemo(() => {
    const live = (enabledAssets.data ?? []).map((a) => a.code);
    const codes = live.length > 0 ? live : FALLBACK_ASSETS;
    // Keep the active filter selectable even if that asset was just disabled.
    return asset && !codes.includes(asset) ? [...codes, asset] : codes;
  }, [enabledAssets.data, asset]);

  const q = useQuery({
    queryKey: ["admin", "batches", { asset, status, cursor }],
    // Forward the signal so a superseded request is aborted when filters change.
    queryFn: ({ signal }) => fetchBatches({ asset, status, cursor }, { signal }),
    // Backend status is the source of truth; keep it fresh while visible.
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    placeholderData: (prev) => prev,
  });

  const setFilter = (apply: () => void) => {
    apply();
    setCursors([null]);
  };

  const clearFilters = () =>
    setFilter(() => {
      setAsset("");
      setStatus("");
    });

  const openBatch = (id: string | null) => {
    const next = new URLSearchParams(search.toString());
    if (id) next.set("batch", id);
    else next.delete("batch");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname);
  };

  const rows = q.data?.data ?? [];

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        preTitle="Settlements"
        title="Settlement batches"
        description="Batch composition, per-settlement status and retry chains, straight from recorded settlement state."
        actions={
          <Button variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching}>
            <RefreshCcw className={`mr-1.5 h-4 w-4 ${q.isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <div
        role="group"
        aria-label="Filter batches"
        className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-card sm:flex-row sm:items-end"
      >
        <FilterSelect
          id="batch-asset"
          label="Asset"
          allLabel="All assets"
          className="sm:w-44"
          value={asset}
          options={assetOptions.map((a) => ({ value: a, label: a }))}
          onChange={(v) => setFilter(() => setAsset(v))}
        />
        <FilterSelect
          id="batch-status"
          label="Status"
          allLabel="All statuses"
          className="sm:w-60"
          value={status}
          options={STATUSES}
          onChange={(v) => setFilter(() => setStatus(v))}
        />
        {(asset || status) && (
          <Button variant="ghost" onClick={clearFilters}>
            <X aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      {q.isError && (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Couldn&apos;t load batches</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => void q.refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {q.isLoading ? (
        <div className="space-y-2" role="status" aria-busy="true" aria-label="Loading batches">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : !q.isError && rows.length === 0 ? (
        <EmptyState
          variant="card"
          icon={PackageCheck}
          title={asset || status ? "No batches match" : "No batches yet"}
          description={asset || status ? "Try a different asset or status." : "Settlement batches will appear here."}
          action={asset || status ? { label: "Reset", onClick: clearFilters } : undefined}
        />
      ) : (
        !q.isError && (
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div
              className={cn("transition-opacity motion-reduce:transition-none", q.isPlaceholderData && "opacity-60")}
              aria-busy={q.isPlaceholderData}
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Batch</TableHead>
                    <TableHead>Asset</TableHead>
                    <TableHead className="text-right">Settlements</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Fees</TableHead>
                    <TableHead className="text-right">Net</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => openBatch(b.id)}
                          className="rounded font-mono text-xs font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Open batch ${b.id}`}
                        >
                          {b.id}
                        </button>
                      </TableCell>
                      <TableCell className="font-medium">{b.asset}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{b.totalCount}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatMoney(b.totalGross)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatMoney(b.totalFees)}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{formatMoney(b.totalNet)}</TableCell>
                      <TableCell>
                        <BatchStatusBadge status={b.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {new Date(b.createdAt).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <nav
              className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/50 px-4 py-3"
              aria-label="Pagination"
            >
              <p className="text-sm text-muted-foreground" role="status">
                {q.data?.total ?? 0} batch{q.data?.total === 1 ? "" : "es"} · Page {cursors.length}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cursors.length <= 1}
                  onClick={() => setCursors((c) => c.slice(0, -1))}
                >
                  <ChevronLeft aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  // Placeholder data belongs to the previous page, so its cursor is stale.
                  disabled={q.isPlaceholderData || !q.data?.nextCursor}
                  onClick={() => q.data?.nextCursor && setCursors((c) => [...c, q.data!.nextCursor])}
                >
                  Next
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            </nav>
          </div>
        )
      )}

      {openId && <BatchDetailDialog batchId={openId} onClose={() => openBatch(null)} />}
    </div>
  );
}

export default function AdminBatchesPage() {
  return (
    <Suspense fallback={null}>
      <BatchesView />
    </Suspense>
  );
}
