import { render, screen } from "@testing-library/react";
import { BatchStatusBadge, ItemStatusBadge } from "../BatchStatusBadge";

describe("BatchStatusBadge", () => {
  it.each([
    ["created", "Created", "neutral"],
    ["processing", "Processing", "info"],
    ["completed", "Completed", "ok"],
    ["completed_with_failures", "Completed with failures", "warn"],
    ["failed", "Failed", "down"],
  ] as const)("renders %s on the %s status tokens", (status, label, tone) => {
    render(<BatchStatusBadge status={status} />);
    const badge = screen.getByText(label);
    expect(badge).toHaveClass(`bg-status-${tone}-bg`, `text-status-${tone}`, `border-status-${tone}-border`);
    expect(badge.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("maps a pending settlement to the warn tokens", () => {
    render(<ItemStatusBadge status="pending" />);
    expect(screen.getByText("Pending")).toHaveClass("bg-status-warn-bg", "text-status-warn");
  });
});
