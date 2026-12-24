import { AlertTriangle, CheckCircle2, Clock, Loader2, XCircle, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui";
import type { BatchStatus, SettlementStatus } from "@/lib/batches/types";
import type { StatusVariant } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

interface StatusDisplay {
  label: string;
  icon: LucideIcon;
  /** Resolves to an audited `--status-*` fg/bg/border triple. */
  variant: StatusVariant;
}

const BATCH: Record<BatchStatus, StatusDisplay> = {
  created: { label: "Created", icon: Clock, variant: "neutral" },
  processing: { label: "Processing", icon: Loader2, variant: "info" },
  completed: { label: "Completed", icon: CheckCircle2, variant: "success" },
  completed_with_failures: { label: "Completed with failures", icon: AlertTriangle, variant: "warning" },
  failed: { label: "Failed", icon: XCircle, variant: "error" },
};

const ITEM: Record<SettlementStatus, StatusDisplay> = {
  pending: { label: "Pending", icon: Clock, variant: "pending" },
  processing: BATCH.processing,
  completed: BATCH.completed,
  failed: BATCH.failed,
};

/** Status is always icon + text, never colour alone. */
function StatusPill({ label, icon: Icon, variant }: StatusDisplay) {
  return (
    <Badge variant={variant} className="font-semibold">
      <Icon className={cn(Icon === Loader2 && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
      {label}
    </Badge>
  );
}

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  return <StatusPill {...BATCH[status]} />;
}

export function ItemStatusBadge({ status }: { status: SettlementStatus }) {
  return <StatusPill {...ITEM[status]} />;
}
