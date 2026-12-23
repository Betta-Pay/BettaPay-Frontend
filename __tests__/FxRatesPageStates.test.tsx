import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

const mockUseRates = jest.fn();

jest.mock("@/lib/api/hooks", () => ({
  useRates: () => mockUseRates(),
}));

jest.mock("next/dynamic", () => () => function ChartStub() {
  return <div data-testid="chart-stub" />;
});

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({
    info: jest.fn(),
    success: jest.fn(),
    error: jest.fn(),
  }),
}));

jest.mock("@/lib/store/rateAlertStore", () => ({
  useRateAlertStore: () => ({
    alerts: [],
    addAlert: jest.fn(),
    toggleAlert: jest.fn(),
    deleteAlert: jest.fn(),
    markAlertTriggered: jest.fn(),
    hydrateFromServer: jest.fn().mockResolvedValue(undefined),
    evaluate: jest.fn().mockResolvedValue(undefined),
  }),
}));

import FxRatesPage from "@/app/(merchant)/fx/page";

function ratesState(overrides: Record<string, unknown> = {}) {
  return {
    data: [
      { from: "USDC", to: "NGN", rate: 1585, change: 1.64, trend: "up" },
    ],
    primaryRate: 1585,
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: jest.fn(),
    ...overrides,
  };
}

describe("FxRatesPage loading and error states (Issue #1115)", () => {
  afterEach(() => jest.clearAllMocks());

  it("renders skeleton cards while rates are pending", () => {
    mockUseRates.mockReturnValue(
      ratesState({ data: [], primaryRate: null, isLoading: true, isFetching: true }),
    );

    render(<FxRatesPage />);

    expect(screen.getByRole("status", { name: /loading live fx rates/i })).toBeInTheDocument();
    expect(screen.getAllByTestId("fx-rate-skeleton-card")).toHaveLength(4);
    expect(screen.queryByText(/spot rate · stellar anchor feed/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("renders skeleton cards on the first fetch even when isLoading is still false", () => {
    mockUseRates.mockReturnValue(
      ratesState({ data: [], primaryRate: null, isFetching: true }),
    );

    render(<FxRatesPage />);

    expect(screen.getByTestId("fx-rates-skeleton")).toBeInTheDocument();
  });

  it("shows an error banner whose Retry button re-triggers useRates", () => {
    const refetch = jest.fn();
    mockUseRates.mockReturnValue(
      ratesState({ isLoading: false, error: "Rates service unavailable", refetch }),
    );

    render(<FxRatesPage />);

    expect(screen.getByRole("alert")).toHaveTextContent("Failed to load live FX rates");
    expect(screen.getByRole("alert")).toHaveTextContent("Rates service unavailable");
    expect(screen.queryByTestId("fx-rates-skeleton")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("renders live rates without skeletons or an error banner on success", () => {
    mockUseRates.mockReturnValue(ratesState());

    render(<FxRatesPage />);

    expect(screen.queryByTestId("fx-rates-skeleton")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByText(/USDC\/NGN/).length).toBeGreaterThan(0);
  });
});

describe("FxRatesPage board and converter (Issue #1283)", () => {
  afterEach(() => jest.clearAllMocks());

  const send = () => screen.getByLabelText("You convert") as HTMLInputElement;
  const receive = () => screen.getByLabelText("You receive") as HTMLInputElement;

  it("converts in both directions, net of the fee", () => {
    mockUseRates.mockReturnValue(ratesState({ primaryRate: 1600 }));
    render(<FxRatesPage />);

    // 1000 * 0.995 * 1600
    expect(receive().value).toBe("1592000");

    fireEvent.change(receive(), { target: { value: "796000" } });
    expect(send().value).toBe("500");

    fireEvent.change(send(), { target: { value: "10" } });
    expect(receive().value).toBe("15920");
  });

  it("lists the pairs returned by the feed", () => {
    mockUseRates.mockReturnValue(
      ratesState({
        data: [
          { from: "USDC", to: "NGN", rate: 1601.5, change: 1.2, trend: "up" },
          { from: "USDC", to: "KES", rate: 129.4, change: -0.22, trend: "down" },
        ],
      }),
    );
    render(<FxRatesPage />);

    const list = screen.getByRole("list", { name: "Live currency pairs" });
    expect(list).toHaveTextContent("₦1,601.50");
    expect(list).toHaveTextContent("USDC/KES");
    expect(list).toHaveTextContent("-0.22%");
  });

  it("refuses to quote when the feed has no rate", () => {
    mockUseRates.mockReturnValue(ratesState({ data: [], primaryRate: null }));
    render(<FxRatesPage />);

    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText(/no live USDC\/NGN rate/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /execute conversion/i })).toBeDisabled();
    expect(document.body).not.toHaveTextContent("1,585");
  });
});
