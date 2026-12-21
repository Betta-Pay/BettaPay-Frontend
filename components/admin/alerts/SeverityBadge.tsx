import { AlertOctagon, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlertSeverity } from "@/lib/alerts/types";

const META: Record<AlertSeverity, { label: string; Icon: typeof Info; className: string }> = {
  critical: { label: "Critical", Icon: AlertOctagon, className: "bg-status-down-bg text-status-down border-status-down-border" },
  warning: { label: "Warning", Icon: AlertTriangle, className: "bg-status-warn-bg text-status-warn border-status-warn-border" },
  info: { label: "Info", Icon: Info, className: "bg-status-info-bg text-status-info border-status-info-border" },
};

/** Severity is conveyed by icon and text, never colour alone. */
export function SeverityBadge({ severity }: { severity: AlertSeverity }) {
  const { label, Icon, className } = META[severity];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold", className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}
