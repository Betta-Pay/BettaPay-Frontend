import { render, screen } from "@testing-library/react";

import { Separator } from "../separator";

describe("Separator", () => {
  it("renders a horizontal separator by default with semantic border token", () => {
    render(<Separator data-testid="divider" />);

    const separator = screen.getByRole("separator");
    expect(separator).toHaveAttribute("data-slot", "separator");
    expect(separator).toHaveAttribute("aria-orientation", "horizontal");
    expect(separator).toHaveClass("bg-border", "h-px", "w-full");
  });

  it("renders a vertical separator when orientation is vertical", () => {
    render(<Separator orientation="vertical" className="mx-2" />);

    const separator = screen.getByRole("separator");
    expect(separator).toHaveAttribute("aria-orientation", "vertical");
    expect(separator).toHaveClass("bg-border", "w-px", "self-stretch", "mx-2");
  });
});
