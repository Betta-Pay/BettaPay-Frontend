"use client";

import type { ReactNode } from "react";
import { ExternalLink, Pencil } from "lucide-react";
import {
  Badge,
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui";
import { isHomeDomain, isHttpsUrl } from "@/lib/anchors/validation";
import type { AnchorWithHealth } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HEALTH_DISPLAY } from "./health";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words text-sm font-medium text-foreground">{children}</dd>
    </div>
  );
}

/** Links only when the stored value is a safe HTTPS URL; otherwise shows it as text. */
function UrlValue({ url, label = url }: { url: string; label?: string }) {
  if (!isHttpsUrl(url)) return <span className="break-all">{label}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 break-all rounded text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
      <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
    </a>
  );
}

const notSet = <span className="font-normal text-muted-foreground">Not configured</span>;

export function AnchorInspectDrawer({
  anchor,
  onClose,
  onEdit,
}: {
  anchor: AnchorWithHealth;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { health, stats, homeDomain } = anchor;
  const display = HEALTH_DISPLAY[health?.status ?? "unchecked"];

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="sm:max-w-lg">
        <DrawerHeader>
          <DrawerTitle className="flex items-center gap-2">
            {anchor.flag && <span aria-hidden="true">{anchor.flag}</span>}
            {anchor.name}
          </DrawerTitle>
          <DrawerDescription>
            {anchor.currency} · {anchor.country}
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody className="space-y-4">
          <Section
            title="Live health"
            action={<Badge variant={display.variant}>{display.label}</Badge>}
          >
            {health?.errorMessage && <p className="text-sm text-status-down">{health.errorMessage}</p>}
            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Latency">{health?.latencyMs != null ? `${health.latencyMs} ms` : "—"}</Fact>
              <Fact label="Checked">{health?.checkedAt ? new Date(health.checkedAt).toLocaleString() : "—"}</Fact>
            </dl>
          </Section>

          <Section title="SEP configuration">
            <dl className="space-y-3">
              <Fact label="Home domain">{homeDomain || notSet}</Fact>
              {homeDomain && isHomeDomain(homeDomain) && (
                <Fact label="stellar.toml">
                  <UrlValue url={`https://${homeDomain}/.well-known/stellar.toml`} />
                </Fact>
              )}
              {anchor.protocols.length === 0 && <Fact label="Protocols">{notSet}</Fact>}
              {anchor.protocols.map((protocol) => {
                const endpoint = anchor.sepEndpoints?.[protocol];
                return (
                  <Fact key={protocol} label={`${protocol} endpoint`}>
                    {endpoint ? <UrlValue url={endpoint} /> : notSet}
                  </Fact>
                );
              })}
            </dl>
          </Section>

          <Section title="Settlement volume (30d)">
            {stats && stats.settlementCount > 0 ? (
              <dl className="grid grid-cols-2 gap-3 tabular-nums">
                <Fact label="Volume">{stats.totalVolumeUsdc.toLocaleString()} USDC</Fact>
                <Fact label="Settlements">{stats.settlementCount.toLocaleString()}</Fact>
                <Fact label="Failures">{stats.failureCount.toLocaleString()}</Fact>
                <Fact label="Failure rate">
                  <span className={cn(stats.failureRate > 2 ? "text-status-down" : "text-status-ok")}>
                    {stats.failureRate.toFixed(2)}%
                  </span>
                </Fact>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">No settlement data in the last 30 days.</p>
            )}
            {stats?.lastSettlementAt && (
              <p className="text-xs text-muted-foreground">
                Last settlement: {new Date(stats.lastSettlementAt).toLocaleString()}
              </p>
            )}
          </Section>

          <Section title="Details">
            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Code">
                <span className="font-mono">{anchor.code}</span>
              </Fact>
              <Fact label="Status">{anchor.enabled ? "Enabled" : "Disabled"}</Fact>
              <Fact label="KYC levels">{anchor.kycLevels.join(", ") || "—"}</Fact>
              <Fact label="Settlement time">{anchor.settlementTime}</Fact>
            </dl>
            {anchor.websiteUrl && <UrlValue url={anchor.websiteUrl} label="Visit website" />}
          </Section>
        </DrawerBody>

        <DrawerFooter showCloseButton>
          <Button type="button" onClick={onEdit}>
            <Pencil aria-hidden="true" />
            Edit anchor
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
