import { AlertTriangle, CheckCircle2, CircleDashed, XCircle, type LucideIcon } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui";
import type { AnchorHealth, AnchorHealthStatus } from "@/lib/types";

const HEALTH_CONFIG: Record<
  AnchorHealthStatus,
  { label: string; variant: BadgeProps["variant"]; icon: LucideIcon }
> = {
  healthy: { label: "Healthy", variant: "success", icon: CheckCircle2 },
  degraded: { label: "Degraded", variant: "warning", icon: AlertTriangle },
  unreachable: { label: "Unreachable", variant: "error", icon: XCircle },
  unchecked: { label: "Unchecked", variant: "neutral", icon: CircleDashed },
};

/** Health indicator for an anchor, with its probe latency when known. */
export function AnchorHealthBadge({ health }: { health: AnchorHealth | null }) {
  const { label, variant, icon: Icon } = HEALTH_CONFIG[health?.status ?? "unchecked"];
  return (
    <span className="inline-flex items-center gap-2">
      <Badge variant={variant} className="font-semibold">
        <Icon aria-hidden="true" />
        {label}
      </Badge>
      {health?.latencyMs != null && (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {health.latencyMs}ms
        </span>
      )}
    </span>
  );
}
