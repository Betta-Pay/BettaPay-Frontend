/**
 * __tests__/PaymentLinkPerformance.test.tsx
 *
 * Guards issue #535: the dashboard "Payment Link Performance" section must
 * render the logged-in merchant's real payment links (from `usePayments`),
 * show an empty/CTA state when there are none, and never fall back to the
 * `link_xxx` mock fixtures in `lib/mock/paymentLinks.ts`.
 */
import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// next/link → plain anchor so href is assertable
jest.mock("next/link", () => {
  const MockLink = ({ children, href, ...rest }: { children: React.ReactNode; href: string; [k: string]: unknown }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  );
  MockLink.displayName = "MockLink";
  return MockLink;
});

const mockUsePayments = jest.fn();
jest.mock("@/lib/api/hooks", () => ({
  usePayments: () => mockUsePayments(),
}));
jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

import {
  PaymentLinkPerformance,
  getConversionRate,
} from "@/components/dashboard/PaymentLinkPerformance";

const withState = (over: Record<string, unknown>) => ({
  data: [],
  isLoading: false,
  error: null,
  refetch: jest.fn(),
  ...over,
});

describe("PaymentLinkPerformance (issue #535)", () => {
  beforeEach(() => mockUsePayments.mockReset());

  it("renders the merchant's real payment links — no link_xxx placeholders", () => {
    mockUsePayments.mockReturnValue(
      withState({
        data: [
          { id: "pl_realA1B2", source: "Invoice #204", clicks: 12, converted: 4, amountUsdc: 500 },
          { id: "pl_realC3D4", source: "Storefront", clicks: 0, converted: 0, amountUsdc: 0 },
        ],
      }),
    );
    render(<PaymentLinkPerformance />);

    const links = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(links).toEqual(expect.arrayContaining(["/payments/pl_realA1B2", "/payments/pl_realC3D4"]));
    // The mock fixtures use ids like `link_01` / `link_xxx` — none must appear.
    for (const href of links) {
      expect(href).not.toMatch(/link_\w+/);
    }
    expect(screen.getByText("Invoice #204")).toBeInTheDocument();
    expect(screen.queryByText(/No payment links yet/i)).not.toBeInTheDocument();
  });

  it("shows an empty/CTA state when the merchant has zero links", () => {
    mockUsePayments.mockReturnValue(withState({ data: [] }));
    render(<PaymentLinkPerformance />);
    expect(screen.getByText(/No payment links yet/i)).toBeInTheDocument();
    expect(screen.queryByText(/link_/i)).not.toBeInTheDocument();
  });

  it("surfaces a load error with retry rather than mock rows", () => {
    const refetch = jest.fn();
    mockUsePayments.mockReturnValue(withState({ data: [], error: "boom", refetch }));
    render(<PaymentLinkPerformance />);
    expect(screen.queryByText(/link_/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("routes the empty-state CTA to the payments page", () => {
    mockPush.mockReset();
    mockUsePayments.mockReturnValue(withState({ data: [] }));
    render(<PaymentLinkPerformance />);
    fireEvent.click(screen.getByRole("button", { name: /create payment link/i }));
    expect(mockPush).toHaveBeenCalledWith("/payments");
  });

  it("renders an accessible conversion bar with aligned figures per link", () => {
    mockUsePayments.mockReturnValue(
      withState({
        data: [
          { id: "pl_a", source: "Invoice #204", clicks: 12, converted: 4, amountUsdc: 500 },
          { id: "pl_b", source: "Storefront", clicks: 0, converted: 0, amountUsdc: 0 },
        ],
      }),
    );
    render(<PaymentLinkPerformance />);

    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute("aria-valuenow", "33");
    expect(bars[0]).toHaveAttribute("aria-label", "Conversion rate for Invoice #204");
    expect(bars[1]).toHaveAttribute("aria-valuenow", "0");

    const items = within(screen.getByRole("list", { name: /top payment links/i })).getAllByRole("listitem");
    expect(within(items[0]).getByText("33%")).toBeInTheDocument();
    expect(within(items[0]).getByText("4 / 12 clicks converted")).toBeInTheDocument();
    expect(within(items[1]).getByText("No data")).toBeInTheDocument();
  });

  it("caps the widget at five links", () => {
    const data = Array.from({ length: 8 }, (_, i) => ({
      id: `pl_${i}`,
      source: `Link ${i}`,
      clicks: 1,
      converted: 1,
      amountUsdc: 1,
    }));
    mockUsePayments.mockReturnValue(withState({ data }));
    render(<PaymentLinkPerformance />);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
  });
});

describe("getConversionRate", () => {
  it("returns null without click data", () => {
    expect(getConversionRate(0, 0)).toBeNull();
    expect(getConversionRate(Number.NaN, 3)).toBeNull();
  });

  it("computes and clamps the rate to 0–100", () => {
    expect(getConversionRate(10, 5)).toBe(50);
    expect(getConversionRate(10, 25)).toBe(100);
    expect(getConversionRate(10, -2)).toBe(0);
  });
});
