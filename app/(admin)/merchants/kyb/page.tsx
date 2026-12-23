"use client";

/**
 * /merchants/kyb — KYB Review Queue
 *
 * Lists merchants whose kybStatus is 'pending' or 'unverified'.
 * Selecting a row opens the KybReviewPane side panel.
 * Approving / rejecting updates the row optimistically without a full reload.
 */

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  CardContent,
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
} from "@/components/ui";
import { ErrorDisplay, EmptyState, PageHeader } from "@/components/shared";
import KybReviewPane from "@/components/admin/KybReviewPane";
import { useKybMerchants, type MerchantKybProfile } from "@/lib/api/hooks";
import {
  ClipboardCheck,
  RefreshCw,
  Building2,
  Globe,
  ChevronRight,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtRelative } from "@/lib/utils/relativeTime";
import { STATUS_TONE_BADGE, type StatusTone } from "@/lib/status/palette";

// ─── Types ────────────────────────────────────────────────────────────────────

type KybStatus = MerchantKybProfile["kybStatus"];

// ─── Status badge ─────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<KybStatus, { label: string; icon: LucideIcon; tone: StatusTone }> = {
  pending: { label: "Pending", icon: Clock, tone: "warn" },
  unverified: { label: "Unverified", icon: AlertCircle, tone: "neutral" },
  approved: { label: "Approved", icon: CheckCircle, tone: "ok" },
  rejected: { label: "Rejected", icon: XCircle, tone: "down" },
};

function KybStatusBadge({ status }: { status: KybStatus }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, icon: AlertCircle, tone: "neutral" as StatusTone };
  const Icon = cfg.icon;
  return (
    <Badge variant="outline" className={cn("text-xs font-semibold gap-1.5 w-fit", STATUS_TONE_BADGE[cfg.tone])}>
      <Icon className="w-3 h-3" aria-hidden="true" />
      {cfg.label}
    </Badge>
  );
}

// ─── Row skeleton ─────────────────────────────────────────────────────────────

function RowSkeleton() {
  return (
    <TableRow>
      <TableCell>
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-56" />
        </div>
      </TableCell>
      <TableCell className="hidden sm:table-cell">
        <Skeleton className="h-4 w-16" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-5 w-20 rounded-full" />
      </TableCell>
      <TableCell>
        <Skeleton className="h-4 w-20" />
      </TableCell>
      <TableCell className="w-8">
        <Skeleton className="h-4 w-4 rounded" />
      </TableCell>
    </TableRow>
  );
}

// ─── Stats row ────────────────────────────────────────────────────────────────

function StatsRow({ merchants }: { merchants: MerchantKybProfile[] }) {
  const pending = merchants.filter((m) => m.kybStatus === "pending").length;
  const unverified = merchants.filter((m) => m.kybStatus === "unverified").length;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      <StatChip label="Total in queue" value={merchants.length} icon={ClipboardCheck} tone="info" />
      <StatChip label="Pending review" value={pending} icon={Clock} tone="warn" />
      <StatChip label="Unverified" value={unverified} icon={AlertCircle} tone="neutral" />
      <StatChip label="Countries" value={new Set(merchants.map((m) => m.country)).size} icon={Globe} tone="progress" />
    </div>
  );
}

function StatChip({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: StatusTone;
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-4 flex items-center gap-3">
        <div className={cn("p-2 rounded-lg border", STATUS_TONE_BADGE[tone])}>
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <p className="text-lg font-bold leading-tight tabular-nums">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function MerchantsKybPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedMerchantId, setSelectedMerchantId] = useState<string | null>(null);

  // ── Data fetch ───────────────────────────────────────────────────────────────

  // Goes through the shared `apiClient`, so the auth, CSRF and token-refresh
  // interceptors apply. The hook's query key is ["admin", "kyb-list", status],
  // which is the key `handleDecision` updates below.
  const {
    data: merchants,
    isLoading,
    error: fetchError,
    refetch,
  } = useKybMerchants(statusFilter);

  // ── Optimistic update after decision ────────────────────────────────────────

  const handleDecision = (merchantId: string, newStatus: "approved" | "rejected") => {
    // Update the list cache optimistically — no full reload needed.
    queryClient.setQueryData<MerchantKybProfile[]>(["admin", "kyb-list", statusFilter], (old) =>
      (old ?? []).map((m) => (m.merchantId === merchantId ? { ...m, kybStatus: newStatus } : m)),
    );
    // Invalidate so the next mount re-fetches clean data
    void queryClient.invalidateQueries({ queryKey: ["admin", "kyb-list"] });
  };

  // ── Filter by status ─────────────────────────────────────────────────────────

  const filteredMerchants =
    statusFilter === "all" ? merchants : merchants.filter((m) => m.kybStatus === statusFilter);

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-full gap-0 overflow-hidden">
      {/* Left: list */}
      <div
        className={cn(
          "flex flex-col flex-1 min-w-0 space-y-5 transition-all duration-300",
          selectedMerchantId ? "hidden lg:flex" : "flex",
        )}
      >
        <PageHeader
          preTitle="Compliance"
          title="KYB Review Queue"
          description="Review merchant KYB submissions and issue approve or reject decisions."
          actions={
            <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-2">
              <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} aria-hidden="true" />
              Refresh
            </Button>
          }
        />

        {/* Stats */}
        {!isLoading && !fetchError && <StatsRow merchants={merchants} />}

        {/* Error */}
        {fetchError && <ErrorDisplay message="Failed to load KYB queue." onRetry={() => void refetch()} />}

        <Card className="shadow-sm overflow-hidden">
          <div className="flex flex-col gap-3 border-b bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <label id="kyb-status-filter-label" className="text-xs font-medium text-muted-foreground whitespace-nowrap">
                Filter status
              </label>
              <Select value={statusFilter} onValueChange={(v) => { if (v) setStatusFilter(v); }}>
                <SelectTrigger aria-labelledby="kyb-status-filter-label" className="w-[180px] h-9 text-sm">
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="pending">Pending review</SelectItem>
                  <SelectItem value="unverified">Unverified</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {!isLoading && (
              <span className="text-xs text-muted-foreground">
                {filteredMerchants.length} {filteredMerchants.length === 1 ? "merchant" : "merchants"}
              </span>
            )}
          </div>

          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Merchant</TableHead>
                  <TableHead className="hidden sm:table-cell">Country</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="w-8"><span className="sr-only">Open</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
                ) : filteredMerchants.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="p-0">
                      <EmptyState
                        icon={ClipboardCheck}
                        title="No merchants in queue"
                        description={
                          statusFilter === "all"
                            ? "There are no merchants awaiting KYB review."
                            : `No merchants with status "${statusFilter}".`
                        }
                        size="compact"
                        className="py-10"
                      />
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMerchants.map((merchant) => {
                    const isSelected = selectedMerchantId === merchant.merchantId;
                    return (
                      <TableRow
                        key={merchant.merchantId}
                        data-state={isSelected ? "selected" : undefined}
                        className={cn("cursor-pointer", isSelected && "bg-primary/5")}
                        onClick={() => setSelectedMerchantId(merchant.merchantId)}
                        aria-current={isSelected ? "true" : undefined}
                      >
                        <TableCell className="min-w-[220px]">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate text-foreground">{merchant.businessName}</p>
                            <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{merchant.industry}</span>
                              <span className="mx-1 text-muted-foreground/50" aria-hidden="true">·</span>
                              <span className="truncate">{merchant.contactEmail}</span>
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground whitespace-nowrap">
                            <Globe className="w-3 h-3" aria-hidden="true" />
                            {merchant.country || "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <KybStatusBadge status={merchant.kybStatus} />
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                          {fmtRelative(merchant.submittedAt)}
                        </TableCell>
                        <TableCell className="w-8 text-muted-foreground">
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Right: review pane */}
      {selectedMerchantId && (
        <div
          className="w-full lg:w-[500px] xl:w-[560px] lg:ml-4 flex-shrink-0 border rounded-xl overflow-hidden shadow-sm bg-background flex flex-col min-h-0"
          style={{ maxHeight: "calc(100vh - 10rem)" }}
        >
          <KybReviewPane
            merchantId={selectedMerchantId}
            onClose={() => setSelectedMerchantId(null)}
            onDecision={handleDecision}
          />
        </div>
      )}
    </div>
  );
}
