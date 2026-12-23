"use client";

import { useRef, useState } from "react";
import { Bell, BellOff, BellRing, Plus, Trash2 } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Toggle,
} from "@/components/ui";
import { EmptyState } from "@/components/shared";
import { useNotify } from "@/lib/hooks/useNotify";
import { useRateAlertStore, type RateAlert } from "@/lib/store/rateAlertStore";
import { cn } from "@/lib/utils";
import { CreateRateAlertDialog, RATE_ALERT_CHANNELS } from "./CreateRateAlertDialog";

const STATUS = {
  triggered: {
    label: "Triggered",
    badge: "warning",
    icon: BellRing,
    tile: "border-status-warn-border bg-status-warn-bg text-status-warn",
  },
  active: {
    label: "Active",
    badge: "success",
    icon: Bell,
    tile: "border-status-ok-border bg-status-ok-bg text-status-ok",
  },
  paused: {
    label: "Paused",
    badge: "neutral",
    icon: BellOff,
    tile: "border-status-neutral-border bg-status-neutral-bg text-status-neutral",
  },
} as const;

function RateAlertCard({
  alert,
  onToggle,
  onDelete,
}: {
  alert: RateAlert;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const status =
    STATUS[alert.triggered ? "triggered" : alert.enabled ? "active" : "paused"];
  const StatusIcon = status.icon;
  const rule = `${alert.pair} ${alert.condition} ₦${alert.target.toLocaleString()}`;

  return (
    <li
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between",
        alert.triggered
          ? "border-status-warn-border bg-card"
          : alert.enabled
            ? "border-border bg-card"
            : "border-dashed border-border bg-muted/50",
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl border",
            status.tile,
          )}
          aria-hidden="true"
        >
          <StatusIcon className="size-4" />
        </span>
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
              {rule}
            </p>
            <Badge variant={status.badge}>{status.label}</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">
              {alert.recurrence === "recurring" ? "Recurring" : "One-time"}
            </span>
            {(alert.channels ?? ["in_app"]).map((channel) => {
              const meta = RATE_ALERT_CHANNELS[channel];
              const ChannelIcon = meta?.icon;
              return (
                <Badge key={channel} variant="outline">
                  {ChannelIcon && <ChannelIcon aria-hidden="true" />}
                  {meta?.label ?? channel}
                </Badge>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2">
        <Toggle
          checked={alert.enabled}
          onCheckedChange={onToggle}
          label={`Alert when ${rule}`}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Delete alert: ${rule}`}
          className="text-muted-foreground hover:bg-status-down-bg hover:text-status-down"
          onClick={onDelete}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

export function RateAlertsPanel() {
  const notify = useNotify();
  const { alerts, toggleAlert, deleteAlert } = useRateAlertStore();
  const [createOpen, setCreateOpen] = useState(false);
  const createButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <Card className="rounded-2xl border border-border bg-card shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold text-foreground">
            FX Rate Alerts
          </CardTitle>
          <CardDescription>
            Get notified, or convert automatically, when a rate hits your target.
          </CardDescription>
        </div>
        <Button
          ref={createButtonRef}
          type="button"
          className="w-full sm:w-auto"
          onClick={() => setCreateOpen(true)}
        >
          <Plus aria-hidden="true" />
          Create alert
        </Button>
      </CardHeader>
      <CardContent>
        {alerts.length === 0 ? (
          <EmptyState
            icon={Bell}
            variant="card"
            title="No active rate alerts"
            description="Create an alert to hear about favorable rates as soon as they happen."
          />
        ) : (
          <ul aria-label="Rate alerts" className="space-y-3">
            {alerts.map((alert) => (
              <RateAlertCard
                key={alert.id}
                alert={alert}
                onToggle={() => {
                  toggleAlert(alert.id);
                  notify.info(alert.enabled ? "Alert paused" : "Alert resumed");
                }}
                onDelete={() => {
                  deleteAlert(alert.id);
                  notify.info("Alert removed");
                  // The focused button is about to unmount; keep focus in the panel.
                  createButtonRef.current?.focus();
                }}
              />
            ))}
          </ul>
        )}
      </CardContent>

      <CreateRateAlertDialog open={createOpen} onOpenChange={setCreateOpen} />
    </Card>
  );
}
