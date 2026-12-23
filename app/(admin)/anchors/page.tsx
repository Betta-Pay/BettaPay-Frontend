"use client";

import { useState, useCallback } from "react";
import {
  Card,
  CardContent,
  Button,
  Badge,
  Toggle,
  Input,
} from "@/components/ui";
import { StatCard, EmptyState } from "@/components/shared";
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

// ─── Main Page ─────────────────────────────────────────────────────────────────

export default function AdminAnchorsPage() {
  const { data, isLoading, error, refetch } = useAnchorHealthMatrix();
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Anchor className="w-7 h-7 text-primary" />
            Anchor Registry
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage SEP-24 anchors, monitor health, and review settlement
            performance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isLoading}
          >
            <RefreshCcw
              className={`w-4 h-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setFormTarget("new")}>
            <Plus className="w-4 h-4 mr-1.5" />
            Add Anchor
          </Button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Anchors"
          icon={Anchor}
          color="primary"
          value={totalAnchors.toString()}
          trend={{ label: `${enabledCount} enabled` }}
        />
        <StatCard
          title="Healthy"
          icon={Activity}
          color="emerald"
          value={healthyCount.toString()}
          trend={{
            label: `${totalAnchors - healthyCount} need attention`,
            color: "text-muted-foreground",
          }}
        />
        <StatCard
          title="30d Volume"
          icon={Globe}
          color="blue"
          value={`${(totalVolume / 1000).toFixed(1)}k`}
          trend={{ label: "USDC total across all anchors" }}
        />
        <StatCard
          title="Settlement Alerts"
          icon={AlertTriangle}
          variant={
            anchors.some((a) => (a.stats?.failureRate ?? 0) > 2)
              ? "destructive"
              : undefined
          }
          value={
            anchors
              .filter((a) => (a.stats?.failureRate ?? 0) > 2)
              .length.toString()
          }
          trend={{ label: "Anchors with >2% failure rate" }}
        />
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search anchors by name, code, currency..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 flex items-center gap-3">
          <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
          <p className="text-sm text-destructive">{error.message}</p>
          <Button
            variant="outline"
            size="sm"
            className="ml-auto"
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Table */}
      <Card className="bg-card border shadow-sm">
        <CardContent className="p-0">
          {isLoading && anchors.length === 0 ? (
            <div className="p-8 flex items-center justify-center">
              <RefreshCcw className="w-5 h-5 animate-spin text-muted-foreground" />
              <span className="ml-2 text-sm text-muted-foreground">
                Loading anchors...
              </span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={Anchor}
                title="No anchors found"
                description={
                  search
                    ? "Try a different search term."
                    : "Add your first anchor to get started."
                }
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Anchor</TableHead>
                  <TableHead>Currency</TableHead>
                  <TableHead>KYC Levels</TableHead>
                  <TableHead>Health</TableHead>
                  <TableHead className="text-right">Volume (30d)</TableHead>
                  <TableHead className="text-right">Fail Rate</TableHead>
                  <TableHead className="text-right">Status</TableHead>
                  <TableHead className="text-right w-[150px]">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((anchor) => {
                  const stats = anchor.stats;
                  const health = anchor.health;
                  return (
                    <TableRow
                      key={anchor.id}
                      className="cursor-pointer"
                      onClick={() => setDetailId(anchor.id)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <span className="text-lg">{anchor.flag}</span>
                          <div>
                            <p className="font-medium text-foreground">
                              {anchor.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {anchor.code}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono font-bold text-primary">
                          {anchor.currency}
                        </span>
                        <p className="text-xs text-muted-foreground">
                          {anchor.country}
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {anchor.kycLevels.map((level) => (
                            <Badge key={level} variant="secondary" className="text-[10px]">
                              {level}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-2 h-2 rounded-full ${STATUS_TONE_DOT[HEALTH_DISPLAY[health?.status ?? "unchecked"].tone]}`}
                          />
                          <span className="text-xs font-medium">
                            {HEALTH_DISPLAY[health?.status ?? "unchecked"].label}
                          </span>
                          {health?.latencyMs != null && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              {health.latencyMs}ms
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="font-mono text-sm font-medium">
                          {stats && stats.settlementCount > 0
                            ? `${stats.totalVolumeUsdc.toLocaleString()}`
                            : "\u2014"}
                        </span>
                        {stats && stats.settlementCount > 0 && (
                          <p className="text-[10px] text-muted-foreground">
                            {stats.settlementCount.toLocaleString()} txns
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {stats && stats.settlementCount > 0 ? (
                          <span
                            className={`font-mono text-sm font-medium ${stats.failureRate > 2 ? "text-status-down" : "text-status-ok"}`}
                          >
                            {stats.failureRate.toFixed(2)}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Toggle
                          checked={anchor.enabled}
                          label={`Enable/disable ${anchor.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggle(anchor.id, anchor.enabled);
                          }}
                        />
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDetailId(anchor.id)}
                            aria-label={`View ${anchor.name} details`}
                          >
                            <Eye className="w-3.5 h-3.5" />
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
                            <Trash2 className="w-3.5 h-3.5" />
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
