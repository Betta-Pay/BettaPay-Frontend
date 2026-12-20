import React from "react";
import { render, screen } from "@testing-library/react";
import { Activity, AlertTriangle, ArrowUpRight } from "lucide-react";
import { StatCard } from "../StatCard";

describe("StatCard", () => {
  it("renders title, tabular-nums value, icon badge, and semantic trend pill without gradients", () => {
    const { container } = render(
      <StatCard
        title="Total Volume (30d)"
        value="$12,345.67"
        icon={Activity}
        color="emerald"
        trend={{ icon: ArrowUpRight, label: "+14.2%", tone: "ok" }}
      />
    );

    expect(screen.getByText("Total Volume (30d)")).toBeInTheDocument();

    const valueEl = container.querySelector('[data-slot="stat-value"]');
    expect(valueEl).toHaveTextContent("$12,345.67");
    expect(valueEl?.className).toContain("tabular-nums");

    const iconEl = container.querySelector('[data-slot="stat-icon"]');
    expect(iconEl?.className).toContain("bg-status-ok-bg");
    expect(iconEl?.className).toContain("text-status-ok");

    const trendEl = container.querySelector('[data-slot="stat-trend"]');
    expect(trendEl).toHaveAttribute("data-tone", "ok");
    expect(trendEl?.className).toContain("bg-status-ok-bg");
    expect(trendEl?.className).toContain("text-status-ok");

    expect(container.querySelector(".bg-gradient-to-br")).not.toBeInTheDocument();
  });

  it("maps legacy trend color hints and destructive variant to semantic --status-* tokens", () => {
    const { container, rerender } = render(
      <StatCard
        title="Live Metric"
        value="42"
        color="purple"
        trend={{ label: "Live API data", color: "text-emerald-600" }}
      />
    );

    expect(container.querySelector('[data-slot="stat-trend"]')).toHaveAttribute(
      "data-tone",
      "ok"
    );

    rerender(
      <StatCard
        title="Pending KYB Reviews"
        value="3"
        icon={AlertTriangle}
        variant="destructive"
        trend={{ label: "Requires immediate action" }}
      />
    );

    const card = container.querySelector('[data-slot="stat-card"]');
    expect(card?.className).toContain("border-status-down-border");

    const trendEl = container.querySelector('[data-slot="stat-trend"]');
    expect(trendEl).toHaveAttribute("data-tone", "down");
    expect(trendEl?.className).toContain("bg-status-down-bg");
  });
});
