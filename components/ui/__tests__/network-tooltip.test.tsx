import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { NetworkTooltip, OFFLINE_MESSAGE } from "../network-tooltip";

describe("NetworkTooltip", () => {
  it("renders children directly with no wrapper when inactive", () => {
    render(
      <NetworkTooltip show={false}>
        <button type="button">Export CSV</button>
      </NetworkTooltip>
    );

    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();
    expect(screen.queryByTestId("network-tooltip-trigger")).not.toBeInTheDocument();
  });

  it("supports the isOnline inverse prop", () => {
    const { rerender } = render(
      <NetworkTooltip isOnline={true}>
        <button type="button">Export CSV</button>
      </NetworkTooltip>
    );

    expect(screen.queryByTestId("network-tooltip-trigger")).not.toBeInTheDocument();

    rerender(
      <NetworkTooltip isOnline={false}>
        <button type="button" disabled>
          Export CSV
        </button>
      </NetworkTooltip>
    );

    const trigger = screen.getByTestId("network-tooltip-trigger");
    expect(trigger).toHaveAttribute("tabindex", "0");
    expect(trigger).toHaveAttribute("aria-label", OFFLINE_MESSAGE);
  });

  it("toggles tooltip content via keyboard and dismisses on Escape", () => {
    render(
      <NetworkTooltip show id="offline-tip" message="Connect to continue">
        <button type="button" disabled>
          Submit
        </button>
      </NetworkTooltip>
    );

    const trigger = screen.getByTestId("network-tooltip-trigger");
    fireEvent.keyDown(trigger, { key: "Enter" });

    const content = screen.getByTestId("network-tooltip-content");
    expect(content).toHaveTextContent("Connect to continue");
    expect(content).toHaveAttribute("id", "offline-tip");
    expect(trigger).toHaveAttribute("aria-describedby", "offline-tip");

    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByTestId("network-tooltip-content")).not.toBeInTheDocument();
  });

  it("toggles on touch tap and closes on outside pointerdown", () => {
    render(
      <div>
        <NetworkTooltip show message="Touch tooltip">
          <button type="button" disabled>
            Action
          </button>
        </NetworkTooltip>
        <button type="button">Outside</button>
      </div>
    );

    const trigger = screen.getByTestId("network-tooltip-trigger");
    fireEvent.pointerDown(trigger, { pointerType: "touch" });
    fireEvent.click(trigger);

    expect(screen.getByTestId("network-tooltip-content")).toHaveTextContent("Touch tooltip");

    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }), {
      pointerType: "touch",
    });
    expect(screen.queryByTestId("network-tooltip-content")).not.toBeInTheDocument();
  });
});
