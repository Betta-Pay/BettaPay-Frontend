import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/payments",
}));

const mockNotify = { success: jest.fn(), error: jest.fn(), info: jest.fn() };
jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => mockNotify,
}));

const mockPost = jest.fn();
jest.mock("@/lib/api/axios", () => ({
  apiClient: { post: (...args: unknown[]) => mockPost(...args) },
}));

const mockUsePayments = jest.fn();
jest.mock("@/lib/api/hooks", () => ({
  usePayments: () => mockUsePayments(),
}));

jest.mock("@/components/payments/CurrencySelector", () => ({
  CurrencySelector: () => <div data-testid="currency-selector" />,
}));

jest.mock("@/components/payments/QRCode", () => ({
  QRCodeModal: ({ open, value }: { open: boolean; value: string }) =>
    open ? <div data-testid="qr-modal">{value}</div> : null,
}));

jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children }: { open?: boolean; children: React.ReactNode }) => (
    <>{open ? <div role="dialog">{children}</div> : null}</>
  ),
  DialogTrigger: ({ render }: { render: React.ReactNode }) => <>{render}</>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import PaymentsPage from "../page";

const makeLink = (i: number, over: Record<string, unknown> = {}) => ({
  id: `pl_${i}`,
  source: `Link ${i}`,
  amountUsdc: 10 * i,
  status: "active",
  createdAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const withLinks = (data: unknown[], over: Record<string, unknown> = {}) => ({
  data,
  isLoading: false,
  error: null,
  refetch: jest.fn(),
  ...over,
});

describe("PaymentsPage list toolbar, filter pills, and card grid", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders a responsive 1 → 2 → 3 column card grid", () => {
    mockUsePayments.mockReturnValue(withLinks([makeLink(1), makeLink(2)]));
    render(<PaymentsPage />);

    const grid = screen.getByTestId("payment-links-grid");
    expect(grid).toHaveClass("grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-3");
    expect(within(grid).getAllByTestId("payment-link-card")).toHaveLength(2);
  });

  it("filters by status pills with live counts", async () => {
    const user = userEvent.setup();
    mockUsePayments.mockReturnValue(
      withLinks([makeLink(1), makeLink(2), makeLink(3, { status: "deactivated" })]),
    );
    render(<PaymentsPage />);

    const group = screen.getByRole("group", { name: /filter by status/i });
    const all = within(group).getByRole("button", { name: /all/i });
    const active = within(group).getByRole("button", { name: /^active/i });
    const deactivated = within(group).getByRole("button", { name: /deactivated/i });

    expect(all).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveTextContent("3");
    expect(active).toHaveTextContent("2");
    expect(deactivated).toHaveTextContent("1");

    await user.click(deactivated);
    expect(deactivated).toHaveAttribute("aria-pressed", "true");
    expect(all).toHaveAttribute("aria-pressed", "false");
    const cards = screen.getAllByTestId("payment-link-card");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByText("Link 3")).toBeInTheDocument();
    expect(within(cards[0]).getByText("Deactivated")).toBeInTheDocument();
  });

  it("searches, shows a search-specific empty state, and clears the search", async () => {
    const user = userEvent.setup();
    mockUsePayments.mockReturnValue(withLinks([makeLink(1), makeLink(2)]));
    render(<PaymentsPage />);

    const search = screen.getByRole("searchbox", { name: /search payment links/i });
    await user.type(search, "no-such-link");
    expect(screen.getByText(/no payment links match your search/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /clear search/i }));
    expect(search).toHaveValue("");
    expect(screen.getAllByTestId("payment-link-card")).toHaveLength(2);
  });

  it("returns to the first page when a filter narrows the results", async () => {
    const user = userEvent.setup();
    const links = Array.from({ length: 8 }, (_, i) => makeLink(i + 1));
    mockUsePayments.mockReturnValue(withLinks(links));
    render(<PaymentsPage />);

    await user.click(screen.getByRole("button", { name: /^next$/i }));
    expect(screen.getByText("2 / 2")).toBeInTheDocument();

    await user.type(screen.getByRole("searchbox", { name: /search payment links/i }), "Link 1");
    expect(screen.getAllByTestId("payment-link-card")).toHaveLength(1);
    expect(screen.queryByText(/no payment links match/i)).not.toBeInTheDocument();
  });

  it("shows the first-run empty state when there are no links", () => {
    mockUsePayments.mockReturnValue(withLinks([]));
    render(<PaymentsPage />);
    expect(screen.getByText(/no payment links yet/i)).toBeInTheDocument();
  });
});
