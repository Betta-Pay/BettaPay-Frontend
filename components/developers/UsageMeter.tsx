import { AlertTriangle } from "lucide-react";
import { Progress } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Share of the allowance at which the meter starts warning. */
const WARNING_PCT = 80;

/** Read a numeric header; a missing header is `NaN`, not `Number(null) === 0`. */
export function readNumericHeader(headers: Headers, name: string): number {
  const value = headers.get(name);
  return value === null || value.trim() === "" ? NaN : Number(value);
}

interface UsageMeterProps {
  limit: number;
  remaining: number;
  /** Accessible name of the progress bar. */
  label: string;
  /** Text shown once usage reaches the warning threshold. */
  warningText: string;
  size?: "sm" | "default" | "lg";
}

/** Usage bar shared by the account rate limit and the per-key usage panel. */
export function UsageMeter({ limit, remaining, label, warningText, size }: UsageMeterProps) {
  const pct =
    limit > 0 ? Math.min(100, Math.max(0, ((limit - remaining) / limit) * 100)) : 0;
  const exhausted = limit > 0 && remaining <= 0;
  const warning = pct >= WARNING_PCT;

  return (
    <div className="space-y-2">
      <Progress
        value={pct}
        label={label}
        size={size}
        variant={exhausted ? "destructive" : warning ? "warning" : "default"}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className="text-muted-foreground">{Math.round(pct)}% used</span>
        {warning && (
          <span
            className={cn(
              "flex items-center gap-1 font-medium",
              exhausted ? "text-status-down" : "text-status-warn",
            )}
          >
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {exhausted ? "Limit reached" : warningText}
          </span>
        )}
      </div>
    </div>
  );
}
