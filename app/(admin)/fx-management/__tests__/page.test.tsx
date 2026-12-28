import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import FxManagementPage from "../page";
import { adminPost } from "@/lib/admin/client";
import { useAdminPolling } from "@/lib/hooks/useAdminPolling";

let mockOnline = true;
jest.mock("@/components/admin/AdminAccess", () => ({
  AdminAccess: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAdminOnline: () => mockOnline,
}));
jest.mock("@/lib/hooks/useAdminPolling", () => ({ useAdminPolling: jest.fn() }));
jest.mock("@/lib/admin/client", () => ({ adminPost: jest.fn() }));
jest.mock("@/components/charts/FxRateChart", () => ({ __esModule: true, default: () => <div>chart</div> }));

const polling = useAdminPolling as jest.Mock;
const post = adminPost as jest.Mock;
const refetch = jest.fn();
const idle = { data: undefined, error: null, isLoading: false, isFetching: false, refetch };

const makeRate = (to: string, extra = {}) => ({
  from: "USDC", to, rate: 1600, updatedAt: new Date().toISOString(), source: "primary", deviationPct: 0.4, ...extra,
});
let results: Record<string, unknown>;

function renderPage() {
  polling.mockImplementation((key: string[]) => ({ ...idle, ...(results[key[2]] as object) }));
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <FxManagementPage />
    </QueryClientProvider>,
  );
}

const breaker = (state: string) => ({
  data: { circuitBreaker: { state, reason: "Provider timeout", updatedAt: new Date().toISOString() }, fallbackEvents: [] },
});

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  results = {
    rates: { data: { rates: [makeRate("NGN"), makeRate("KES", { rate: 129 })] } },
    health: breaker("closed"),
    history: { data: { data: [] } },
  };
});

const field = (name: RegExp | string, role = "spinbutton") => screen.getByRole(role, { name });

describe("FxManagementPage (issue #1298)", () => {
  it("adds no nested <main> and marks the selected pair", async () => {
    const { container } = renderPage();
    expect(container.querySelector("main")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "FX management" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "USDC/NGN" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "USDC/KES" }));
    expect(screen.getByRole("heading", { name: "Manual override for USDC/KES" })).toBeInTheDocument();
  });

  it("announces an open circuit breaker as an alert", () => {
    results.health = breaker("OPEN");
    renderPage();
    const banner = screen.getByRole("alert");
    expect(banner).toHaveTextContent("Circuit breaker open");
    expect(banner).toHaveTextContent("Provider timeout");
  });

  it("shows an unknown breaker state verbatim", () => {
    results.health = breaker("draining");
    renderPage();
    expect(screen.getByText("Circuit breaker: draining")).toBeInTheDocument();
  });

  it("flags stale rates and active overrides", () => {
    results.rates = {
      data: {
        rates: [
          makeRate("NGN", {
            updatedAt: new Date(Date.now() - 600_000).toISOString(),
            override: { rate: 1700, expiresAt: new Date(Date.now() + 600_000).toISOString(), reason: "Feed outage" },
          }),
        ],
      },
    };
    renderPage();
    expect(screen.getByText("Stale")).toBeInTheDocument();
    expect(screen.getByText("Manual override")).toBeInTheDocument();
    expect(screen.getByText("1,700")).toBeInTheDocument();
    expect(screen.getByText("Feed outage")).toBeInTheDocument();
  });

  it("validates inline, confirms, then posts the override", async () => {
    post.mockResolvedValue({});
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Review override" }));
    expect(field("Rate")).toHaveAccessibleDescription("Enter a rate greater than zero.");
    expect(field("Reason", "textbox")).toHaveAccessibleDescription("Give a reason for the audit log.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await userEvent.type(field("Rate"), "1680");
    await userEvent.type(field("Reason", "textbox"), " Feed outage ");
    await userEvent.click(screen.getByRole("button", { name: "Review override" }));
    const dialog = await screen.findByRole("dialog", { name: "Confirm rate override" });
    expect(dialog).toHaveTextContent("+5.00%");
    expect(post).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole("button", { name: "Apply override" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/admin/fx/overrides", {
        from: "USDC", to: "NGN", rate: 1680, reason: "Feed outage", expiresAt: expect.any(String),
      }),
    );
    expect(await screen.findByText(/USDC\/NGN override saved/)).toBeInTheDocument();
  });

  it("keeps the dialog open with the error when saving fails", async () => {
    post.mockRejectedValue(new Error("Backend rejected it"));
    renderPage();
    await userEvent.type(field("Rate"), "1680");
    await userEvent.type(field("Reason", "textbox"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Review override" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Apply override" }));
    expect(await within(dialog).findByText("Backend rejected it")).toBeInTheDocument();
  });

  it("does not carry a typed rate over to another pair", async () => {
    renderPage();
    await userEvent.type(field("Rate"), "1680");
    await userEvent.click(screen.getByRole("button", { name: "USDC/KES" }));
    expect(field("Rate")).toHaveValue(null);
  });

  it("explains offline mode and disables changes", () => {
    mockOnline = false;
    renderPage();
    expect(screen.getByText(/you’re offline/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Review override" })).toBeDisabled();
  });

  it("offers retry when rates fail to load", async () => {
    results.rates = { error: new Error("Rates down") };
    renderPage();
    await userEvent.click(within(screen.getByRole("alert")).getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalled();
  });
});
