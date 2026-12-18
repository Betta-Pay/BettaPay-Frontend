import { render, screen } from "@testing-library/react";

import { Badge } from "../badge";

describe("Badge component", () => {
  it.each([
    ["success", "bg-status-ok-bg", "text-status-ok", "border-status-ok-border"],
    ["warning", "bg-status-warn-bg", "text-status-warn", "border-status-warn-border"],
    ["pending", "bg-status-warn-bg", "text-status-warn", "border-status-warn-border"],
    ["error", "bg-status-down-bg", "text-status-down", "border-status-down-border"],
    ["destructive", "bg-status-down-bg", "text-status-down", "border-status-down-border"],
    ["info", "bg-status-info-bg", "text-status-info", "border-status-info-border"],
    ["progress", "bg-status-progress-bg", "text-status-progress", "border-status-progress-border"],
    ["neutral", "bg-status-neutral-bg", "text-status-neutral", "border-status-neutral-border"],
  ] as const)(
    "maps %s variant to semantic --status-* token classes",
    (variant, bgClass, textClass, borderClass) => {
      render(<Badge variant={variant}>{variant}</Badge>);

      const badge = screen.getByText(variant);
      expect(badge).toHaveAttribute("data-slot", "badge");
      expect(badge).toHaveClass("rounded-full", bgClass, textClass, borderClass);
    }
  );
});
