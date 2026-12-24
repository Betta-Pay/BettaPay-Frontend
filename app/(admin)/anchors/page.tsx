"use client";

import { useState, useCallback } from "react";
import {
  Card,
  CardContent,
  Alert,
  AlertDescription,
  Button,
  Badge,
  Toggle,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
  Skeleton,
} from "@/components/ui";
import { StatCard, EmptyState, PageHeader } from "@/components/shared";
import { AnchorHealthBadge } from "@/components/admin/anchors/AnchorHealthBadge";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui";
import {
  Anchor,
  Search,
  Plus,
  RefreshCcw,
  Activity,
  AlertTriangle,
  Pencil,
  Trash2,
  Eye,
  Globe,
} from "lucide-react";
import type { AnchorWithHealth } from "@/lib/types";
import { AnchorFormDialog } from "@/components/admin/anchors/AnchorFormDialog";
import { AnchorInspectDrawer } from "@/components/admin/anchors/AnchorInspectDrawer";
import { HEALTH_DISPLAY } from "@/components/admin/anchors/health";
import { STATUS_TONE_DOT } from "@/lib/status/palette";

// ─── Inline hooks (kept local to avoid polluting global hooks for now) ────────

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/axios";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/utils/apiError";

function useAnchorHealthMatrix() {
  return useQuery<{ data: AnchorWithHealth[] }, Error>({
    queryKey: ["admin", "anchors", "health"],
    queryFn: async () => {
      const res = await apiClient.get<{ data: AnchorWithHealth[] }>(
        "/api/admin/anchors/health"
      );
      return res.data;
    },
    refetchInterval: 30_000,
  });
}

function useToggleAnchor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      await apiClient.patch(`/api/admin/anchors/${encodeURIComponent(id)}`, {
        enabled,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "anchors"] });
    },
    onError: (error, { enabled }) => {
      toast.error(`Failed to ${enabled ? "enable" : "disable"} anchor`, {
        description: getErrorMessage(error),
      });
    },
  });
}

function useDeleteAnchor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/admin/anchors/${encodeURIComponent(id)}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "anchors"] });
    },
    onError: (error) => {
      toast.error("Failed to delete anchor", {
        description: getErrorMessage(error),
      });
    },
  });
}

function useCreateAnchor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      name: string;
      code: string;
      currency: string;
      country: string;
      flag: string;
      kycLevels: string[];
      settlementTime: string;
      websiteUrl: string | null;
    }) => {
      const res = await apiClient.post<{ data: AnchorType }>(
        "/api/admin/anchors",
        data
      );
      return res.data.data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin", "anchors"] });
    },
    onError: (error) => {
      toast.error("Failed to create anchor", {
        description: getErrorMessage(error),
      });
    },
  });
}

/** Failure rate (%) above which an anchor's settlements need attention. */
const FAILURE_RATE_ALERT_PCT = 2;

const failureRateClass = (rate: number) =>
  rate > FAILURE_RATE_ALERT_PCT ? "text-status-down" : "text-status-ok";

// ─── Detail Drawer ─────────────────────────────────────────────────────────────

function AnchorDetailDialog({
  anchor,
  open,
  onOpenChange,
}: {
  anchor: AnchorWithHealth;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const health = anchor.health;
  const stats = anchor.stats;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="text-lg">{anchor.flag}</span>
            {anchor.name}
          </DialogTitle>
          <DialogDescription>
            {anchor.currency} · {anchor.country}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Health Status */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground">
              Live Health Status
            </h4>
            <AnchorHealthBadge health={health} />
            {health?.errorMessage && (
              <p className="text-xs text-destructive">{health.errorMessage}</p>
            )}
            {health?.checkedAt && (
              <p className="text-xs text-muted-foreground">
                Checked: {new Date(health.checkedAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Settlement Stats */}
          <div className="rounded-xl border border-border p-4 space-y-3">
            <h4 className="text-sm font-semibold text-foreground">
              Settlement Volume (30d)
            </h4>
            {stats && stats.settlementCount > 0 ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Volume</p>
                  <p className="text-sm font-bold font-mono">
                    {stats.totalVolumeUsdc.toLocaleString()} USDC
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Settlements</p>
                  <p className="text-sm font-bold">
                    {stats.settlementCount.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Failures</p>
                  <p className="text-sm font-bold text-destructive">
                    {stats.failureCount}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Failure Rate</p>
                  <p
                    className={`text-sm font-bold ${failureRateClass(stats.failureRate)}`}
                  >
                    {stats.failureRate.toFixed(2)}%
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                No settlement data in the last 30 days.
              </p>
            )}
            {stats?.lastSettlementAt && (
              <p className="text-xs text-muted-foreground">
                Last settlement:{" "}
                {new Date(stats.lastSettlementAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Meta */}
          <div className="rounded-xl border border-border p-4 space-y-2">
            <h4 className="text-sm font-semibold text-foreground">
              Configuration
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <span className="text-muted-foreground">Code</span>
              <span className="font-mono font-medium">{anchor.code}</span>
              <span className="text-muted-foreground">KYC Levels</span>
              <span>{anchor.kycLevels.join(", ")}</span>
              <span className="text-muted-foreground">Settlement Time</span>
              <span>{anchor.settlementTime}</span>
              <span className="text-muted-foreground">Status</span>
              <span>{anchor.enabled ? "Enabled" : "Disabled"}</span>
            </div>
            {anchor.websiteUrl && (
              <a
                href={anchor.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
              >
                <ExternalLink className="w-3 h-3" />
                Visit website
              </a>
            )}
          </div>
        </div>

        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}

// ─── Create Dialog ─────────────────────────────────────────────────────────────

function CreateAnchorDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const createMutation = useCreateAnchor();
  const [form, setForm] = useState({
    name: "",
    code: "",
    currency: "",
    country: "",
    flag: "",
    kycLevels: "basic",
    settlementTime: "",
    websiteUrl: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(
      {
        name: form.name,
        code: form.code,
        currency: form.currency,
        country: form.country,
        flag: form.flag,
        kycLevels: form.kycLevels.split(",").map((s) => s.trim()) as string[],
        settlementTime: form.settlementTime || "Pending",
        websiteUrl: form.websiteUrl || null,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          setForm({
            name: "",
            code: "",
            currency: "",
            country: "",
            flag: "",
            kycLevels: "basic",
            settlementTime: "",
            websiteUrl: "",
          });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add New Anchor</DialogTitle>
          <DialogDescription>
            Register a new SEP-24 anchor for fiat settlement.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Name *
              </label>
              <Input
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="Cowrie Integrated"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Code *
              </label>
              <Input
                value={form.code}
                onChange={(e) =>
                  setForm((f) => ({ ...f, code: e.target.value }))
                }
                placeholder="COWRIE"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Currency *
              </label>
              <Input
                value={form.currency}
                onChange={(e) =>
                  setForm((f) => ({ ...f, currency: e.target.value }))
                }
                placeholder="NGN"
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Country *
              </label>
              <Input
                value={form.country}
                onChange={(e) =>
                  setForm((f) => ({ ...f, country: e.target.value }))
                }
                placeholder="Nigeria"
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Flag emoji
              </label>
              <Input
                value={form.flag}
                onChange={(e) =>
                  setForm((f) => ({ ...f, flag: e.target.value }))
                }
                placeholder="\u{1F1F3}\u{1F1EC}"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                KYC Levels
              </label>
              <Input
                value={form.kycLevels}
                onChange={(e) =>
                  setForm((f) => ({ ...f, kycLevels: e.target.value }))
                }
                placeholder="basic, intermediate"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Settlement Time
              </label>
              <Input
                value={form.settlementTime}
                onChange={(e) =>
                  setForm((f) => ({ ...f, settlementTime: e.target.value }))
                }
                placeholder="Instant (< 2 mins)"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">
                Website URL
              </label>
              <Input
                value={form.websiteUrl}
                onChange={(e) =>
                  setForm((f) => ({ ...f, websiteUrl: e.target.value }))
                }
                placeholder="https://..."
              />
            </div>
          </div>

          {createMutation.isError && (
            <p className="text-xs text-destructive">
              {(createMutation.error as Error).message}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Add Anchor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminAnchorsPage() {
  const { data, isLoading, isFetching, error, refetch } = useAnchorHealthMatrix();
  const toggleMutation = useToggleAnchor();
  const deleteMutation = useDeleteAnchor();
  const [search, setSearch] = useState("");
  const [detailId, setDetailId] = useState<string | null>(null);
  // "new" opens the create form; an anchor opens the edit form.
  const [formTarget, setFormTarget] = useState<AnchorWithHealth | "new" | null>(
    null
  );

  const anchors = data?.data ?? [];
  // Looked up by id so the drawer follows the 30s refresh and any edit.
  const detailAnchor = anchors.find((a) => a.id === detailId) ?? null;

  const filtered = anchors.filter(
    (a) =>
      a.name.toLowerCase().includes(search.toLowerCase()) ||
      a.code.toLowerCase().includes(search.toLowerCase()) ||
      a.currency.toLowerCase().includes(search.toLowerCase()) ||
      a.country.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggle = useCallback(
    (id: string, currentEnabled: boolean) => {
      toggleMutation.mutate({ id, enabled: !currentEnabled });
    },
    [toggleMutation]
  );

  const handleDelete = useCallback(
    (id: string) => {
      if (confirm("Remove this anchor? This action cannot be undone.")) {
        deleteMutation.mutate(id);
      }
    },
    [deleteMutation]
  );

  // Summary stats
  const totalAnchors = anchors.length;
  const enabledCount = anchors.filter((a) => a.enabled).length;
  const healthyCount = anchors.filter(
    (a) => a.health?.status === "healthy"
  ).length;
  const totalVolume = anchors.reduce(
    (sum, a) => sum + (a.stats?.totalVolumeUsdc ?? 0),
    0
  );
  const alertCount = anchors.filter(
    (a) => (a.stats?.failureRate ?? 0) > FAILURE_RATE_ALERT_PCT
  ).length;
  const attentionCount = totalAnchors - healthyCount;

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        eyebrow="Settlement"
        title="Anchor Registry"
        description="Manage SEP-24 anchors, monitor health, and review settlement performance."
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => void refetch()}
              disabled={isFetching}
              className="flex-1 sm:flex-none"
            >
              <RefreshCcw
                className={isFetching ? "animate-spin motion-reduce:animate-none" : undefined}
                aria-hidden="true"
              />
              Refresh
            </Button>
            <Button onClick={() => setCreateOpen(true)} className="flex-1 sm:flex-none">
              <Plus aria-hidden="true" />
              Add Anchor
            </Button>
          </>
        }
      />

      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <StatCard
          title="Total Anchors"
          icon={Anchor}
          color="primary"
          value={totalAnchors.toString()}
          trend={{ label: `${enabledCount} enabled`, tone: "neutral" }}
        />
        <StatCard
          title="Healthy"
          icon={Activity}
          color="emerald"
          value={healthyCount.toString()}
          trend={
            attentionCount > 0
              ? { label: `${attentionCount} need attention`, tone: "warn" }
              : { label: "None need attention", tone: "neutral" }
          }
        />
        <StatCard
          title="30d Volume"
          icon={Globe}
          color="blue"
          value={`${(totalVolume / 1000).toFixed(1)}k`}
          trend={{ label: "USDC total across all anchors", tone: "neutral" }}
        />
        <StatCard
          title="Settlement Alerts"
          icon={AlertTriangle}
          variant={alertCount > 0 ? "destructive" : undefined}
          value={alertCount.toString()}
          trend={{ label: `Anchors with >${FAILURE_RATE_ALERT_PCT}% failure rate` }}
        />
      </div>

      {/* Search */}
      <Input
        type="search"
        aria-label="Search anchors"
        placeholder="Search by name, code, currency..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        leadingIcon={<Search />}
        containerClassName="sm:max-w-sm"
      />

      {/* Error */}
      {error && (
        <Alert variant="error">
          <AlertTriangle aria-hidden="true" />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 break-words">{error.message}</span>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Table */}
      <Card className="py-0">
        <CardContent className="p-0">
          {isLoading ? (
            <div role="status" aria-label="Loading anchors" className="space-y-3 p-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Anchor}
              title="No anchors found"
              description={
                search
                  ? "Try a different search term."
                  : "Add your first anchor to get started."
              }
            />
          ) : (
            <Table className="min-w-[60rem]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Anchor</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>KYC Levels</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead numeric>Volume (30d)</TableHead>
                  <TableHead numeric>Fail Rate</TableHead>
                  <TableHead>Enabled</TableHead>
                  <TableHead className="pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((anchor) => {
                  const stats =
                    anchor.stats && anchor.stats.settlementCount > 0 ? anchor.stats : null;
                  const isToggling =
                    toggleMutation.isPending && toggleMutation.variables?.id === anchor.id;
                  return (
                    <TableRow
                      key={anchor.id}
                      className="cursor-pointer"
                      onClick={() => setDetailId(anchor.id)}
                    >
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-3">
                          <span className="text-lg" aria-hidden="true">{anchor.flag}</span>
                          <div>
                            <p className="font-medium text-foreground">{anchor.name}</p>
                            <p className="font-mono text-xs text-muted-foreground">
                              {anchor.code}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="font-mono font-semibold text-foreground">
                          {anchor.currency}
                        </p>
                        <p className="text-xs text-muted-foreground">{anchor.country}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {anchor.kycLevels.map((level) => (
                            <Badge key={level} variant="secondary">
                              {level}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <AnchorHealthBadge health={anchor.health} />
                      </TableCell>
                      <TableCell numeric>
                        {stats ? (
                          <>
                            <p className="font-mono font-medium text-foreground">
                              {stats.totalVolumeUsdc.toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {stats.settlementCount.toLocaleString()} txns
                            </p>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell numeric>
                        {stats ? (
                          <span
                            className={`font-mono font-medium ${failureRateClass(stats.failureRate)}`}
                          >
                            {stats.failureRate.toFixed(2)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Toggle
                          hideLabel
                          checked={anchor.enabled}
                          disabled={isToggling}
                          label={`Enable/disable ${anchor.name}`}
                          onCheckedChange={() => handleToggle(anchor.id, anchor.enabled)}
                        />
                      </TableCell>
                      <TableCell
                        className="pr-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDetailId(anchor.id)}
                            aria-label={`View ${anchor.name} details`}
                          >
                            <Eye aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setFormTarget(anchor)}
                            aria-label={`Edit ${anchor.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => handleDelete(anchor.id)}
                            aria-label={`Remove ${anchor.name}`}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {detailAnchor && (
        <AnchorInspectDrawer
          anchor={detailAnchor}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setFormTarget(detailAnchor);
          }}
        />
      )}

      {formTarget && (
        <AnchorFormDialog
          anchor={formTarget === "new" ? null : formTarget}
          onClose={() => setFormTarget(null)}
        />
      )}
    </div>
  );
}
