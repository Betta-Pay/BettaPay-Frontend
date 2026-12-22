"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/axios";
import { Globe2 } from "lucide-react";
import { EmptyState, ErrorDisplay } from "@/components/shared";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { Anchor, SepProtocol } from "@/lib/types";

interface AnchorListResponse {
  data: Anchor[];
}

type ProtocolFilter = "all" | SepProtocol;

const PROTOCOL_FILTERS: ReadonlyArray<{ value: ProtocolFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "SEP-24", label: "SEP-24" },
  { value: "SEP-31", label: "SEP-31" },
];

const PROTOCOL_FILTER_TITLES: Record<ProtocolFilter, string> = {
  all: "Show anchors supporting any protocol",
  "SEP-24": "Show anchors supporting SEP-24 interactive deposit/withdrawal",
  "SEP-31": "Show anchors supporting SEP-31 cross-border direct payments",
};

const PROTOCOL_BADGE_STYLES: Record<SepProtocol, string> = {
  "SEP-24": "bg-status-info-bg text-status-info border-status-info-border",
  "SEP-31": "bg-status-progress-bg text-status-progress border-status-progress-border",
};

function usePublicAnchors() {
  return useQuery<AnchorListResponse, Error>({
    queryKey: ["public", "anchors"],
    queryFn: async () => {
      const res = await apiClient.get<AnchorListResponse>("/api/anchors");
      return res.data ?? { data: [] };
    },
    staleTime: 60_000,
  });
}

export default function LiveAnchorTable() {
  const { data, isLoading, error, refetch } = usePublicAnchors();
  const [protocolFilter, setProtocolFilter] = useState<ProtocolFilter>("all");
  const anchors = useMemo(() => data?.data ?? [], [data]);

  const filteredAnchors = useMemo(
    () =>
      protocolFilter === "all"
        ? anchors
        : anchors.filter((anchor) => (anchor.protocols ?? []).includes(protocolFilter)),
    [anchors, protocolFilter]
  );

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-48 rounded-lg" />
        </div>
        {[1, 2, 3].map((row) => (
          <Skeleton key={row} className="h-12 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card p-6">
        <ErrorDisplay
          message="Unable to load anchor data."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (anchors.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card">
        <EmptyState
          icon={Globe2}
          title="No anchors are currently available."
          description="Supported Stellar SEP-24 and SEP-31 settlement anchors will appear here once configured."
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card">
      <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-medium text-foreground">
          Filter by protocol
        </span>
        <div
          role="tablist"
          aria-label="Filter anchors by SEP protocol"
          className="flex rounded-lg border border-border/60 bg-muted/40 p-0.5"
        >
          {PROTOCOL_FILTERS.map((filter) => {
            const isActive = protocolFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                title={PROTOCOL_FILTER_TITLES[filter.value]}
                className={cn(
                  "flex-1 rounded-md px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setProtocolFilter(filter.value)}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="border-border hover:bg-transparent">
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold">Country</TableHead>
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold">Currency</TableHead>
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold">Licensed Anchor</TableHead>
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold">Protocols</TableHead>
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold">KYC Level</TableHead>
            <TableHead className="py-3.5 px-6 text-xs uppercase tracking-wider font-semibold text-right">Settlement Time</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredAnchors.length === 0 ? (
            <EmptyState
              colSpan={6}
              icon={Globe2}
              title={`No anchors support ${protocolFilter}.`}
              description="Try selecting All or another Stellar SEP protocol."
            />
          ) : (
            filteredAnchors.map((anchor) => (
              <TableRow key={anchor.id} className="border-border hover:bg-muted/30">
                <TableCell className="py-4 px-6 font-medium text-foreground">
                  <span className="inline-flex items-center gap-3">
                    <span className="text-xl" aria-hidden="true">{anchor.flag}</span>
                    <span>{anchor.country}</span>
                  </span>
                </TableCell>
                <TableCell className="py-4 px-6 font-mono font-bold text-primary tabular-nums">
                  {anchor.currency}
                </TableCell>
                <TableCell className="py-4 px-6 text-foreground font-medium">
                  {anchor.name}
                </TableCell>
                <TableCell className="py-4 px-6">
                  <div className="flex flex-wrap gap-1.5">
                    {(anchor.protocols ?? []).map((protocol) => (
                      <span
                        key={protocol}
                        className={cn(
                          "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
                          PROTOCOL_BADGE_STYLES[protocol]
                        )}
                      >
                        {protocol}
                      </span>
                    ))}
                    {(anchor.protocols ?? []).length === 0 && (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="py-4 px-6">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted text-foreground border border-border">
                    {anchor.kycLevels
                      .map((l) => l.charAt(0).toUpperCase() + l.slice(1))
                      .join(", ")}
                  </span>
                </TableCell>
                <TableCell className="py-4 px-6 text-right font-medium text-status-ok tabular-nums">
                  {anchor.settlementTime}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
