import { render, screen } from "@testing-library/react";
import { DiffView } from "../DiffView";

describe("DiffView", () => {
  it("puts removed values on red and added values on green status surfaces", () => {
    render(<DiffView changes={{ before: { gone: "old" }, after: { fresh: "new" } }} />);
    expect(screen.getByText("Removed")).toBeInTheDocument();
    expect(screen.getByText("Added")).toBeInTheDocument();
    expect(screen.getByTestId("diff-before").parentElement).toHaveClass("bg-status-down-bg", "text-status-down");
    expect(screen.getByTestId("diff-after").parentElement).toHaveClass("bg-status-ok-bg", "text-status-ok");
    // Sides are named for screen readers, not only coloured.
    expect(screen.getByText("Before:")).toHaveClass("sr-only");
    expect(screen.getByText("After:")).toHaveClass("sr-only");
  });

  it("handles missing and identical changes", () => {
    const { rerender } = render(<DiffView changes={null} />);
    expect(screen.getByText(/no change details/i)).toBeInTheDocument();
    rerender(<DiffView changes={{ before: { a: 1 }, after: { a: 1 } }} />);
    expect(screen.getByText(/identical/i)).toBeInTheDocument();
  });
});
