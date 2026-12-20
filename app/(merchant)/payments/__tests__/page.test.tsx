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

const DialogCtx = React.createContext<{ open: boolean; onOpenChange?: (open: boolean) => void }>({
  open: false,
});

jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({
    open = false,
    onOpenChange,
    children,
  }: {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: React.ReactNode;
  }) => (
    <DialogCtx.Provider value={{ open, onOpenChange }}>{children}</DialogCtx.Provider>
  ),
  DialogTrigger: ({ render }: { render: React.ReactElement }) => {
    const { onOpenChange } = React.useContext(DialogCtx);
    return React.cloneElement(render, {
      onClick: () => onOpenChange?.(true),
    });
  },
  DialogContent: ({ children }: { children: React.ReactNode }) => {
    const { open } = React.useContext(DialogCtx);
    return open ? <div role="dialog">{children}</div> : null;
  },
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

describe("PaymentsPage Create, Edit, and Delete dialogs", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPost.mockResolvedValue({ data: { id: "pl_new" } });
  });

  it("updates the Create dialog live preview and validates inline errors", async () => {
    const user = userEvent.setup();
    mockUsePayments.mockReturnValue(withLinks([makeLink(1)]));
    render(<PaymentsPage />);

    await user.click(screen.getByRole("button", { name: /new payment link/i }));
    const dialog = screen.getByRole("dialog");

    // Empty label & invalid redirect URL trigger inline alerts
    await user.type(within(dialog).getByLabelText(/redirect url/i), "not-a-url");
    await user.click(within(dialog).getByRole("button", { name: /create link/i }));
    expect(within(dialog).getByText(/label is required/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/enter a valid http:\/\/ or https:\/\/ url/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();

    // Filling valid fields updates the live preview
    await user.type(within(dialog).getByLabelText(/title \/ label/i), "Design Sprint");
    await user.type(within(dialog).getByLabelText(/amount \(optional\)/i), "250");
    await user.clear(within(dialog).getByLabelText(/redirect url/i));
    await user.type(within(dialog).getByLabelText(/redirect url/i), "https://store.example/thanks");

    const preview = within(dialog).getByTestId("create-link-preview");
    expect(within(preview).getByText("Design Sprint")).toBeInTheDocument();
    expect(within(preview).getByText("250 USDC")).toBeInTheDocument();
    expect(within(preview).getByText("https://store.example/thanks")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /create link/i }));
    expect(mockPost).toHaveBeenCalledWith(
      "/api/payment-links",
      expect.objectContaining({
        label: "Design Sprint",
        amount: 250,
        currency: "USDC",
        redirectUrl: "https://store.example/thanks",
      }),
    );
  });

  it("renders a live preview in the Edit dialog and saves changes", async () => {
    const user = userEvent.setup();
    mockUsePayments.mockReturnValue(withLinks([makeLink(1, { source: "Retainer", amountUsdc: 120 })]));
    render(<PaymentsPage />);

    await user.click(screen.getByRole("button", { name: /edit link/i }));
    const dialog = screen.getByRole("dialog");
    const preview = within(dialog).getByTestId("edit-link-preview");
    expect(within(preview).getByText("Retainer")).toBeInTheDocument();

    const titleInput = within(dialog).getByLabelText(/title \/ label/i);
    await user.clear(titleInput);
    await user.type(titleInput, "Retainer Q2");
    expect(within(preview).getByText("Retainer Q2")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /save changes/i }));
    expect(mockNotify.success).toHaveBeenCalledWith("Payment link updated successfully");
  });

  it("shows a destructive summary in the Delete dialog and confirms deletion", async () => {
    const user = userEvent.setup();
    mockUsePayments.mockReturnValue(withLinks([makeLink(1, { source: "Old Link", amountUsdc: 45 })]));
    render(<PaymentsPage />);

    await user.click(screen.getByRole("button", { name: /delete link/i }));
    const dialog = screen.getByRole("dialog");
    const summary = within(dialog).getByTestId("delete-link-summary");
    expect(within(summary).getByText("Old Link")).toBeInTheDocument();
    expect(within(summary).getByText("45 USDC")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /^delete$/i }));
    expect(mockNotify.info).toHaveBeenCalledWith("Payment link deleted");
  });
});
