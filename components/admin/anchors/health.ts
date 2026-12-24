import type { StatusTone, StatusVariant } from "@/lib/status/palette";
import type { AnchorHealthStatus } from "@/lib/types";

export const HEALTH_DISPLAY: Record<AnchorHealthStatus, { label: string; tone: StatusTone; variant: StatusVariant }> = {
  healthy: { label: "Healthy", tone: "ok", variant: "success" },
  degraded: { label: "Degraded", tone: "warn", variant: "warning" },
  unreachable: { label: "Unreachable", tone: "down", variant: "error" },
  unchecked: { label: "Unchecked", tone: "neutral", variant: "neutral" },
};
