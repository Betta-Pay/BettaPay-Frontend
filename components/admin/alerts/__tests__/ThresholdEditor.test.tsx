import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThresholdEditor } from "../ThresholdEditor";

const baseRule = {
  id: "settlement_failure_rate",
  metric: "settlement_failure_rate",
  name: "Settlement failure rate",
  description: "Failed settlements",
  unit: "%",
  enabled: true,
  threshold: 5,
  windowMinutes: 15,
  severity: "critical",
  updatedAt: "2026-12-01T00:00:00Z",
};

let rules = [{ ...baseRule }];
const updateRule = jest.fn();

jest.mock("@/lib/alerts/useAlertFeed", () => ({
  useAlertFeed: () => ({ rules, loaded: true, error: null, updateRule }),
}));

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

const threshold = () => screen.getByLabelText(/Threshold/) as HTMLInputElement;
const type = (value: string) => fireEvent.change(threshold(), { target: { value } });

describe("ThresholdEditor (issue #1309)", () => {
  beforeEach(() => {
    rules = [{ ...baseRule }];
    updateRule.mockReset().mockResolvedValue(undefined);
  });

  it("shows the save bar only while there are unsaved changes", () => {
    render(<ThresholdEditor />);
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    type("8");
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    type("5");
    expect(screen.queryByText("Unsaved changes")).not.toBeInTheDocument();
    type("8");
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(threshold().value).toBe("5");
  });

  it("keeps what is being typed when a poll replaces the rules", () => {
    const { rerender } = render(<ThresholdEditor />);
    type("8");
    rules = [{ ...baseRule, windowMinutes: 30 }];
    rerender(<ThresholdEditor />);
    expect(threshold().value).toBe("8");
    expect((screen.getByLabelText(/Window/) as HTMLInputElement).value).toBe("30");
  });

  it.each(["0", "-1", "", "abc", "1000001"])("blocks saving an out-of-bounds threshold %p", (value) => {
    render(<ThresholdEditor />);
    type(value);
    expect(threshold()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("saves valid numbers", async () => {
    render(<ThresholdEditor />);
    type("7.5");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(updateRule).toHaveBeenCalledWith("settlement_failure_rate", {
        enabled: true,
        threshold: 7.5,
        windowMinutes: 15,
        severity: "critical",
      }),
    );
  });
});
