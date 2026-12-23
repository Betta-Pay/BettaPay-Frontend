"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, Check } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/batches/derive";
import type { BatchDetail, BatchSettlement, BatchStatus, SettlementStatus } from "@/lib/batches/types";
import { BatchStatusBadge } from "./BatchStatusBadge";

async function fetchDetail(id: string): Promise<BatchDetail> {
  const res = await fetch(`/api/admin/batches/${encodeURIComponent(id)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(res.status === 404 ? "Batch not found" : "Couldn't load batch");
  return (await res.json()).data as BatchDetail;
}

const STEPS = ["Created", "Processing", "Completed"] as const;
const COMPOSITION_STATUSES: SettlementStatus[] = ["completed", "processing", "pending", "failed"];

/** Which step is current, taken from the derived (real) batch status. */
function stepIndex(status: BatchStatus): number {
  if (status === "created") return 0;
  if (status === "processing") return 1;
  return 2;
}

function Stepper({ status }: { status: BatchStatus }) {
  const current = stepIndex(status);
  const finalLabel =
    status === "failed" ? "Failed" : status === "completed_with_failures" ? "Completed with failures" : "Completed";
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Batch progress">
      {STEPS.map((label, i) => {
        const done = i < current || (i === 2 && current === 2);
        const active = i === current && !done;
        return (
          <li
            key={label}
            className="flex items-center gap-2 text-sm"
            aria-current={i === current ? "step" : undefined}
          >
            <span
              className={cn(
                "flex h-6 w-6 items-center justify-center rounded-full border text-xs tabular-nums",
                done && "border-primary bg-primary text-primary-foreground",
                active && "border-primary text-primary",
                !done && !active && "border-border text-muted-foreground",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn(i === current ? "font-semibold" : "text-muted-foreground")}>
              {i === 2 ? finalLabel : label}
            </span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-border" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

function Chain({ chain, byId }: { chain: string[]; byId: Map<string, BatchSettlement> }) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-xs" aria-label="Retry chain">
      {chain.map((id, i) => {
        const row = byId.get(id);
        const superseded = i < chain.length - 1;
        return (
          <li key={id} className="flex items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1",
                superseded ? "border-dashed bg-muted/50 text-muted-foreground" : "border-border bg-background",
              )}
            >
              <span className="font-mono">{id}</span>
              {row && <StatusBadge status={row.status} />}
              {superseded && <span className="font-medium">superseded</span>}
              {i === 0 && chain.length > 1 && <span className="font-medium">original</span>}
              {i > 0 && <span className="font-medium tabular-nums">retry {i}</span>}
            </span>
            {i < chain.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

export function BatchDetailDialog({ batchId, onClose }: { batchId: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ["admin", "batches", batchId], queryFn: () => fetchDetail(batchId), retry: false });
  const d = q.data;
  const byId = new Map((d?.members ?? []).map((m) => [m.id, m as BatchSettlement]));
  const retried = (d?.chains ?? []).filter((c) => c.length > 1);
  const failedHeads = (d?.chains ?? [])
    .map((c) => c[c.length - 1])
    .filter((head): head is BatchSettlement => Boolean(head && head.status === "failed"));
  const hasFailures = Boolean(d && (d.status === "failed" || d.status === "completed_with_failures" || d.counts.failed > 0));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Batch <span className="font-mono">{batchId}</span>
          </DialogTitle>
          <DialogDescription>
            Status is derived from the settlements&apos; recorded states and the batch&apos;s processed time.
          </DialogDescription>
        </DialogHeader>

        {q.isLoading && (
          <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading batch">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {q.isError && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertTitle>Couldn&apos;t load batch</AlertTitle>
            <AlertDescription>
              <p>{(q.error as Error).message}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={() => void q.refetch()}>
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {d && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Stepper status={d.status} />
              <BatchStatusBadge status={d.status} />
            </div>

            {hasFailures && (
              <Alert variant="destructive" data-testid="batch-failure-callout">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>
                  {d.status === "failed" ? "Batch failed" : "Batch has failed settlements"}
                </AlertTitle>
                <AlertDescription className="space-y-2">
                  <p className="tabular-nums">
                    {d.counts.failed} of {d.chains.length} settlement{" "}
                    {d.chains.length === 1 ? "chain" : "chains"} ended in a failed state.
                  </p>
                  {failedHeads.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-medium">Failed:</span>
                      {failedHeads.map((head) => (
                        <Link
                          key={head.id}
                          href={`/admin/transactions?settlement=${encodeURIComponent(head.id)}`}
                          className="rounded border border-destructive/40 bg-background/80 px-1.5 py-0.5 font-mono underline-offset-2 hover:underline"
                        >
                          {head.id}
                        </Link>
                      ))}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}

            <section aria-labelledby="batch-composition" className="space-y-3" data-testid="composition-summary">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 id="batch-composition" className="text-sm font-semibold">
                  Composition summary
                </h3>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {d.chains.length} {d.chains.length === 1 ? "settlement" : "settlements"} · {d.memberCount}{" "}
                  {d.memberCount === 1 ? "attempt" : "attempts"} · {retried.length} retried
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 text-sm sm:grid-cols-4">
                {[
                  ["Asset", d.asset],
                  ["Gross", `${formatMoney(d.totalGross)} ${d.asset}`],
                  ["Fees", `${formatMoney(d.totalFees)} ${d.asset}`],
                  ["Net", `${formatMoney(d.totalNet)} ${d.asset}`],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted-foreground">{k}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {COMPOSITION_STATUSES.map((status) => (
                  <div
                    key={status}
                    className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
                  >
                    <StatusBadge status={status} />
                    <span className="font-semibold tabular-nums">{d.counts[status]}</span>
                  </div>
                ))}
              </div>
            </section>

            <section aria-labelledby="batch-timeline">
              <h3 id="batch-timeline" className="mb-2 text-sm font-semibold">
                Timeline
              </h3>
              <ol className="space-y-1.5 border-l pl-4">
                {d.timeline.map((e) => (
                  <li key={e.key} className="text-sm">
                    <span className="font-medium">{e.label}</span>{" "}
                    <time dateTime={e.at} className="text-muted-foreground tabular-nums">
                      {new Date(e.at).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            </section>

            {retried.length > 0 && (
              <section aria-labelledby="batch-retries" data-testid="retry-chains">
                <h3 id="batch-retries" className="mb-2 text-sm font-semibold">
                  Retry chains ({retried.length})
                </h3>
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Original</TableHead>
                        <TableHead className="text-right">Attempts</TableHead>
                        <TableHead>Chain</TableHead>
                        <TableHead className="text-right">Latest net</TableHead>
                        <TableHead>Latest status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {retried.map((c) => {
                        const original = c[0];
                        const latest = c[c.length - 1];
                        return (
                          <TableRow
                            key={original.id}
                            className={cn(latest.status === "failed" && "bg-destructive/5")}
                          >
                            <TableCell className="align-top">
                              <span className="font-mono text-xs">{original.id}</span>
                              <div className="text-xs text-muted-foreground">{original.merchantId}</div>
                            </TableCell>
                            <TableCell className="text-right align-top text-xs font-medium tabular-nums">
                              {c.length}
                            </TableCell>
                            <TableCell className="align-top">
                              <Chain chain={c.map((x) => x.id)} byId={byId} />
                            </TableCell>
                            <TableCell className="text-right align-top text-xs font-medium tabular-nums">
                              {formatMoney(latest.netAmount)} {latest.asset}
                            </TableCell>
                            <TableCell className="align-top">
                              <StatusBadge status={latest.status} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </section>
            )}

            <section aria-labelledby="batch-members">
              <h3 id="batch-members" className="mb-2 text-sm font-semibold">
                Settlements ({d.members.length})
              </h3>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Settlement</TableHead>
                      <TableHead>Merchant</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Fee</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Retry</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.members.map((m) => (
                      <TableRow
                        key={m.id}
                        className={cn(
                          m.superseded && "bg-muted/40",
                          !m.superseded && m.status === "failed" && "bg-destructive/5",
                        )}
                      >
                        <TableCell>
                          <Link
                            href={`/admin/transactions?settlement=${encodeURIComponent(m.id)}`}
                            className="font-mono text-xs text-primary hover:underline"
                          >
                            {m.id}
                          </Link>
                        </TableCell>
                        <TableCell className="text-xs">{m.merchantId}</TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatMoney(m.grossAmount)} {m.asset}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {formatMoney(m.feeAmount)} {m.asset}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatMoney(m.netAmount)} {m.asset}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={m.status} />
                        </TableCell>
                        <TableCell className="text-xs">
                          {m.superseded ? (
                            <span>
                              Superseded by <span className="font-mono">{m.supersededById}</span>
                            </span>
                          ) : m.chain.length > 1 ? (
                            <span className="tabular-nums">Latest attempt ({m.chain.length})</span>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
