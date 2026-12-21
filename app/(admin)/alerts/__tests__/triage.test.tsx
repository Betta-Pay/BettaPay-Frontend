import React from "react";
import { render, screen } from "@testing-library/react";
import { SeverityBadge } from "@/components/admin/alerts/SeverityBadge";
import { SimulateMetricPanel } from "@/components/admin/alerts/SimulateMetricPanel";
import { sortForTriage } from "@/lib/alerts/triage";
import type { AlertEvent } from "@/lib/alerts/types";

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

const event = (id: string, severity: AlertEvent["severity"], status: AlertEvent["status"], createdAt: string) =>
  ({ id, severity, status, createdAt }) as AlertEvent;

describe("alert triage (issue #1308)", () => {
  it("orders unresolved first, then by severity, then newest", () => {
    const events = [
      event("resolved-critical", "critical", "resolved", "2026-12-05T00:00:00Z"),
      event("info", "info", "open", "2026-12-04T00:00:00Z"),
      event("critical-old", "critical", "acknowledged", "2026-12-01T00:00:00Z"),
      event("warning", "warning", "open", "2026-12-03T00:00:00Z"),
      event("critical-new", "critical", "open", "2026-12-02T00:00:00Z"),
      event("critical-undated", "critical", "open", "not-a-date"),
    ];
    const original = events.map((e) => e.id);

    expect(sortForTriage(events).map((e) => e.id)).toEqual([
      "critical-new",
      "critical-old",
      "critical-undated",
      "warning",
      "info",
      "resolved-critical",
    ]);
    expect(events.map((e) => e.id)).toEqual(original);
  });

  it.each([
    ["critical", "Critical", "status-down"],
    ["warning", "Warning", "status-warn"],
    ["info", "Info", "status-info"],
  ] as const)("uses the status tokens for %s", (severity, label, token) => {
    render(<SeverityBadge severity={severity} />);
    expect(screen.getByText(label)).toHaveClass(`text-${token}`, `bg-${token}-bg`, `border-${token}-border`);
  });

  it("labels the simulator as development only", () => {
    render(<SimulateMetricPanel rules={[]} simulate={jest.fn()} />);
    expect(screen.getByText("Development only")).toBeInTheDocument();
  });
});
