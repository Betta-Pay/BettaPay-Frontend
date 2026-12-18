import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ChartFrame, ChartTooltipSurface } from "@/components/charts/ChartFrame";

describe("ChartFrame", () => {
  const sampleTable = {
    caption: "Daily revenue summary",
    columns: [
      { key: "day", label: "Day" },
      { key: "revenue", label: "Revenue", align: "right" as const },
    ],
    rows: [
      { day: "Mon", revenue: "$1,200" },
      { day: "Tue", revenue: "$2,100" },
    ],
  };

  it("renders standardized header, responsive height tokens, and dark-mode tooltip classes", () => {
    const { container } = render(
      <ChartFrame
        ariaLabel="Revenue overview"
        title="Revenue Overview"
        description="Daily USDC settlements"
        height={320}
        mobileHeight={220}
      >
        <div data-testid="chart-content">Chart SVG</div>
      </ChartFrame>,
    );

    expect(screen.getByRole("region", { name: "Revenue overview" })).toBeInTheDocument();
    expect(screen.getByText("Revenue Overview")).toBeInTheDocument();
    expect(screen.getByText("Daily USDC settlements")).toBeInTheDocument();
    expect(screen.getByTestId("chart-content")).toBeInTheDocument();

    const canvas = container.querySelector('[data-slot="chart-canvas"]') as HTMLElement;
    expect(canvas).toHaveClass("h-[var(--chart-height-mobile)]", "sm:h-[var(--chart-height)]");
    expect(canvas.style.getPropertyValue("--chart-height")).toBe("320px");
    expect(canvas.style.getPropertyValue("--chart-height-mobile")).toBe("220px");
    expect(canvas.className).toContain("recharts-default-tooltip");
  });

  it("switches between chart view and accessible data table view when tableData is provided", () => {
    render(
      <ChartFrame
        ariaLabel="Revenue overview"
        title="Revenue Overview"
        tableData={sampleTable}
      >
        <div data-testid="chart-content">Chart SVG</div>
      </ChartFrame>,
    );

    const chartBtn = screen.getByRole("button", { name: /chart view/i });
    const tableBtn = screen.getByRole("button", { name: /table view/i });

    expect(chartBtn).toHaveAttribute("aria-pressed", "true");
    expect(tableBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("chart-content")).toBeInTheDocument();

    fireEvent.click(tableBtn);

    expect(chartBtn).toHaveAttribute("aria-pressed", "false");
    expect(tableBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByTestId("chart-content")).not.toBeInTheDocument();

    const table = screen.getByRole("table", { name: "Revenue overview data table" });
    expect(table).toBeInTheDocument();
    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(screen.getByText("$1,200")).toBeInTheDocument();

    fireEvent.click(chartBtn);
    expect(screen.getByTestId("chart-content")).toBeInTheDocument();
  });

  it("renders loading and empty states distinctly with header preserved", () => {
    const { rerender } = render(
      <ChartFrame
        ariaLabel="Revenue overview"
        title="Revenue Overview"
        isLoading
        tableData={sampleTable}
      >
        <div>Chart</div>
      </ChartFrame>,
    );

    expect(screen.getByTestId("chart-loading")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /table view/i })).not.toBeInTheDocument();

    rerender(
      <ChartFrame
        ariaLabel="Revenue overview"
        title="Revenue Overview"
        isEmpty
        emptyTitle="No settlements yet"
        emptyDescription="Settlements will show up here."
        tableData={sampleTable}
      >
        <div>Chart</div>
      </ChartFrame>,
    );

    expect(screen.getByTestId("chart-empty")).toBeInTheDocument();
    expect(screen.getByText("No settlements yet")).toBeInTheDocument();
  });

  it("renders ChartTooltipSurface with theme-aware popover styling", () => {
    const { container } = render(
      <ChartTooltipSurface title="Jan 10">
        <span>$2,400</span>
      </ChartTooltipSurface>,
    );

    const surface = container.querySelector('[data-slot="chart-tooltip-surface"]');
    expect(surface).toHaveClass("bg-popover", "text-popover-foreground", "border-border");
    expect(screen.getByText("Jan 10")).toBeInTheDocument();
    expect(screen.getByText("$2,400")).toBeInTheDocument();
  });
});
