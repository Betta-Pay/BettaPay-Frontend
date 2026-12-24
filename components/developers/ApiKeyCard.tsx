"use client";

import { Check, Copy, RefreshCcw, Trash2 } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { cn } from "@/lib/utils";
import { KeyEnvironmentBadge, type KeyEnvironment } from "./KeyEnvironmentBadge";
import { KeyUsagePanel } from "./KeyUsagePanel";

export interface ApiKey {
  id: string;
  name: string;
  prefix: string;
  suffix: string;
  created: string;
  lastUsed: string;
  type: KeyEnvironment;
  scope: string;
  /** Set once a replacement has been generated through rotation. */
  replaced?: boolean;
}

interface ApiKeyCardProps {
  apiKey: ApiKey;
  copied: boolean;
  /** Rotation needs the network; revoking and copying stay available. */
  canRotate: boolean;
  onCopy: () => void;
  onRotate: () => void;
  onRevoke: () => void;
}

export function ApiKeyCard({
  apiKey,
  copied,
  canRotate,
  onCopy,
  onRotate,
  onRevoke,
}: ApiKeyCardProps) {
  const details = [
    { label: "Scope", value: apiKey.scope.replace("_", " / ") },
    { label: "Created", value: apiKey.created },
    { label: "Last used", value: apiKey.lastUsed },
  ];

  return (
    <li
      className={cn(
        "rounded-xl border border-l-4 border-border bg-card p-4",
        apiKey.type === "live" ? "border-l-status-ok" : "border-l-status-warn",
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-sm font-semibold text-foreground">{apiKey.name}</h3>
            <KeyEnvironmentBadge environment={apiKey.type} />
            {apiKey.replaced && <Badge variant="neutral">Replaced</Badge>}
          </div>
          <div className="flex items-center gap-1">
            <code className="min-w-0 break-all font-mono text-xs text-muted-foreground">
              {apiKey.prefix}••••••••{apiKey.suffix.replace(/^\.+/, "")}
            </code>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Copy masked ID of ${apiKey.name}`}
              onClick={onCopy}
            >
              {copied ? (
                <Check className="text-status-ok" aria-hidden="true" />
              ) : (
                <Copy className="text-muted-foreground" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 flex-1 sm:flex-none"
            aria-label={`Rotate ${apiKey.name}`}
            disabled={!canRotate || apiKey.replaced}
            onClick={onRotate}
          >
            <RefreshCcw aria-hidden="true" /> Rotate
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="min-h-11 flex-1 sm:flex-none"
            aria-label={`Revoke ${apiKey.name}`}
            onClick={onRevoke}
          >
            <Trash2 aria-hidden="true" /> Revoke
          </Button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 border-t border-border pt-4 md:grid-cols-2">
        <dl className="grid grid-cols-3 gap-3 self-start text-xs">
          {details.map(({ label, value }) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-0.5 break-words font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
        <KeyUsagePanel keyId={apiKey.id} />
      </div>
    </li>
  );
}
