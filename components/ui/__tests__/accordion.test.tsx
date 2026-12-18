import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../accordion";

describe("Accordion", () => {
  it("renders items with consistent border rhythm and reduced-motion chevron", () => {
    const { container } = render(
      <Accordion>
        <AccordionItem value="fees">
          <AccordionTrigger>How are settlement fees calculated?</AccordionTrigger>
          <AccordionContent>A flat 0.5% fee applies per settled payment.</AccordionContent>
        </AccordionItem>
      </Accordion>
    );

    const item = container.querySelector('[data-slot="accordion-item"]');
    const trigger = screen.getByRole("button", {
      name: /how are settlement fees calculated/i,
    });
    const chevron = trigger.querySelector("svg");

    expect(item).toHaveClass("border-b", "border-border", "last:border-b-0");
    expect(trigger).toHaveClass(
      "min-h-[44px]",
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
      "motion-reduce:transition-none"
    );
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    expect(chevron).toHaveClass("motion-reduce:transition-none");
  });

  it("toggles panel visibility and open state on trigger click", async () => {
    const user = userEvent.setup();

    render(
      <Accordion>
        <AccordionItem value="settlement">
          <AccordionTrigger>When do payouts settle?</AccordionTrigger>
          <AccordionContent>Settlements finalize within seconds on Stellar.</AccordionContent>
        </AccordionItem>
      </Accordion>
    );

    const trigger = screen.getByRole("button", { name: /when do payouts settle/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("data-panel-open");
    expect(
      screen.getByText("Settlements finalize within seconds on Stellar.")
    ).toBeVisible();
  });
});
