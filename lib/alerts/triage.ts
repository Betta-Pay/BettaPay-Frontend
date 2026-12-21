import type { AlertEvent, AlertSeverity } from "./types";

const SEVERITY_RANK: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };

const raisedAt = (event: AlertEvent): number => Date.parse(event.createdAt) || 0;

/**
 * Feed order: unresolved alerts before resolved ones, then by severity, then
 * newest first. Returns a new array.
 */
export function sortForTriage(events: readonly AlertEvent[]): AlertEvent[] {
  return [...events].sort(
    (a, b) =>
      Number(a.status === "resolved") - Number(b.status === "resolved") ||
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      raisedAt(b) - raisedAt(a),
  );
}
