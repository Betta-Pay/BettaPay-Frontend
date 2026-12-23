import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useParams: () => ({ linkId: "link_01" }),
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("next/dynamic", () => {
  return (loader: unknown) => {
    void loader;
    return function MockClicksChart() {
      return <div data-testid="clicks-chart" />;
    };
  };
});

const mockNotify = {
  success: jest.fn(),
  error: jest.fn(),
  info: jest.fn(),
};
jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => mockNotify,
}));

jest.mock("@/components/payments/LinkAnalytics", () => ({
  LinkAnalytics: () => <div data-testid="link-analytics" />,
}));

jest.mock("@/components/payments/QRCode", () => ({
  QRCodeModal: ({ open }: { open: boolean }) =>
    open ? <div data-testid="qr-modal" /> : null,
}));

jest.mock("@/components/ui/dialog", () => ({
  Dialog: ({
    open,
    children,
  }: {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: React.ReactNode;
  }) => (open ? <div role="dialog">{children}</div> : null),
  DialogContent: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  DialogTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p>{children}</p>
  ),
  DialogFooter: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));

import PaymentLinkDetailPage from "../page";

describe("PaymentLinkDetailPage header, status switch, and quick-copy URL bar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: jest.fn().mockResolvedValue(undefined),
      },
    });
  });

  it("renders breadcrumb navigation and link summary metadata", () => {
    render(<PaymentLinkDetailPage />);

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.getByRole("link", { name: "Payment Links" })).toHaveAttribute(
      "href",
      "/payments",
    );
    expect(
      screen.getByRole("heading", { name: "Consulting Retainer Q3" }),
    ).toBeInTheDocument();
  });

  it("copies the public checkout URL from the quick-copy bar", async () => {
    const user = userEvent.setup();
    // userEvent.setup() installs its own clipboard stub, so spy on that one.
    const writeText = jest.spyOn(navigator.clipboard, "writeText");
    render(<PaymentLinkDetailPage />);

    const urlBar = screen.getByTestId("quick-copy-url-bar");
    expect(urlBar).toHaveTextContent("/pay/link_01");

    await user.click(screen.getByRole("button", { name: /copy url/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        expect.stringContaining("/pay/link_01"),
      );
    });
    expect(mockNotify.success).toHaveBeenCalledWith("Link copied to clipboard");
    expect(screen.getByRole("link", { name: /open public checkout/i })).toHaveAttribute(
      "href",
      "/pay/link_01",
    );
  });

  it("toggles active and paused states via the status switch", async () => {
    const user = userEvent.setup();
    render(<PaymentLinkDetailPage />);

    const pauseSwitch = screen.getByRole("switch", {
      name: "Pause payment link",
    });
    expect(pauseSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(pauseSwitch);
    expect(
      screen.getByRole("heading", { name: "Deactivate Payment Link" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Yes, Deactivate" }));
    expect(mockNotify.success).toHaveBeenCalledWith("Payment link deactivated");

    const activateSwitch = screen.getByRole("switch", {
      name: "Activate payment link",
    });
    expect(activateSwitch).toHaveAttribute("aria-checked", "false");

    await user.click(activateSwitch);
    expect(mockNotify.success).toHaveBeenCalledWith("Payment link reactivated");
  });

  it("opens the action menu and triggers QR modal and delete confirmation", async () => {
    const user = userEvent.setup();
    render(<PaymentLinkDetailPage />);

    await user.click(
      screen.getByRole("button", { name: "Payment link actions" }),
    );
    await user.click(await screen.findByText("Show QR code"));
    expect(screen.getByTestId("qr-modal")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Payment link actions" }),
    );
    await user.click(await screen.findByText("Delete link"));
    expect(
      screen.getByRole("heading", { name: "Delete Payment Link" }),
    ).toBeInTheDocument();
  });
});
