import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockNotify = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
jest.mock("@/lib/hooks/useNotify", () => ({ useNotify: () => mockNotify }));

import { RateAlertsPanel } from "../RateAlertsPanel";
import { useRateAlertStore } from "@/lib/store/rateAlertStore";

describe("RateAlertsPanel (#1285)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({}) });
    useRateAlertStore.setState({ alerts: [] });
  });

  it("creates an alert from the dialog with the chosen channels", async () => {
    const user = userEvent.setup();
    render(<RateAlertsPanel />);
    expect(screen.getByText("No active rate alerts")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Create alert" }));
    const dialog = await screen.findByRole("dialog", { name: "Create rate alert" });

    expect(within(dialog).getByRole("button", { name: "In-app" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(within(dialog).getByRole("button", { name: "Email" }));
    await user.type(within(dialog).getByLabelText("Target rate (₦)"), "1650");
    await user.click(within(dialog).getByRole("button", { name: "Create alert" }));

    expect(useRateAlertStore.getState().alerts).toEqual([
      expect.objectContaining({
        pair: "USDC/NGN",
        condition: "above",
        target: 1650,
        recurrence: "once",
        channels: ["in_app", "email"],
      }),
    ]);
    expect(mockNotify.success).toHaveBeenCalledWith("One-time rate alert created");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("USDC/NGN above ₦1,650")).toBeInTheDocument();
  });

  it("explains invalid fields inline and focuses the first one", async () => {
    const user = userEvent.setup();
    render(<RateAlertsPanel />);

    await user.click(screen.getByRole("button", { name: "Create alert" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "In-app" }));
    await user.click(within(dialog).getByRole("button", { name: "Create alert" }));

    const target = within(dialog).getByLabelText("Target rate (₦)");
    expect(target).toHaveFocus();
    expect(target).toHaveAttribute("aria-invalid", "true");
    expect(target).toHaveAccessibleDescription("Enter a target rate greater than 0.");
    expect(within(dialog).getByText("Pick at least one delivery channel.")).toBeInTheDocument();
    expect(useRateAlertStore.getState().alerts).toHaveLength(0);
  });

  it("pauses, resumes and deletes an alert with visible feedback", async () => {
    const user = userEvent.setup();
    useRateAlertStore.setState({
      alerts: [
        {
          id: "a1",
          pair: "EURC/NGN",
          condition: "below",
          target: 1700,
          enabled: true,
          recurrence: "recurring",
          channels: ["webhook"],
        },
      ],
    });
    render(<RateAlertsPanel />);

    const toggle = screen.getByRole("switch", { name: "Alert when EURC/NGN below ₦1,700" });
    expect(toggle).toBeChecked();
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.getByText("Webhook")).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(mockNotify.info).toHaveBeenCalledWith("Alert paused");

    await user.click(screen.getByRole("button", { name: "Delete alert: EURC/NGN below ₦1,700" }));
    expect(screen.getByText("No active rate alerts")).toBeInTheDocument();
    expect(mockNotify.info).toHaveBeenCalledWith("Alert removed");
    expect(screen.getByRole("button", { name: "Create alert" })).toHaveFocus();
  });
});
