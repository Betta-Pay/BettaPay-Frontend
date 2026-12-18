import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Stepper } from "../Stepper";

const STEPS = [
  "Business info",
  "Currency",
  "Settlement",
  "Webhook",
  "Verification",
  "Review",
];

describe("Stepper", () => {
  it("renders compact mobile summary pill + progress bar alongside the 6-node rail", () => {
    render(<Stepper steps={STEPS} currentStep={2} onStepClick={jest.fn()} />);

    const summary = screen.getByTestId("stepper-mobile-summary");
    expect(summary).toHaveTextContent("Step 3 of 6");
    expect(summary).toHaveTextContent("Settlement");
    expect(summary).toHaveTextContent("50%");

    expect(
      screen.getByRole("progressbar", { name: "Step 3 of 6: Settlement" })
    ).toHaveAttribute("aria-valuenow", "50");

    const stepButtons = screen.getAllByRole("button");
    expect(stepButtons).toHaveLength(6);
    expect(stepButtons[2]).toHaveAttribute("aria-current", "step");
    expect(screen.getAllByTestId("completed-icon")).toHaveLength(2);
  });

  it("calls onStepClick with the selected step index", async () => {
    const user = userEvent.setup();
    const onStepClick = jest.fn();

    render(<Stepper steps={STEPS} currentStep={3} onStepClick={onStepClick} />);

    await user.click(
      screen.getByRole("button", { name: /Step 2: Currency \(completed\)/i })
    );
    expect(onStepClick).toHaveBeenCalledWith(1);
  });
});
