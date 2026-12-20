import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Footer from "../Footer";

jest.mock("next/image", () => ({
  __esModule: true,
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  default: (props: Record<string, unknown>) => <img {...props} />,
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    className,
    ...rest
  }: React.PropsWithChildren<{
    href?: string;
    className?: string;
    [key: string]: unknown;
  }>) => (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ),
}));

jest.mock("@/lib/rum", () => ({
  recordRumEvent: jest.fn(),
}));

describe("Footer", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/status/health") {
        return {
          ok: true,
          json: async () => ({
            aggregatedAt: "2026-12-18T00:00:00.000Z",
            services: [
              { service: "horizon", label: "Horizon API", status: "healthy" },
              { service: "soroban", label: "Soroban RPC", status: "healthy" },
              { service: "sep24", label: "SEP-24 Anchor", status: "healthy" },
              { service: "postgres", label: "PostgreSQL", status: "healthy" },
            ],
          }),
        } as Response;
      }
      return {
        ok: true,
        json: async () => ({ success: true }),
      } as Response;
    }) as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("renders balanced brand and navigation link columns", async () => {
    render(<Footer />);

    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Product" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Developers" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Company" })).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("link", { name: "Integration Guides" })).toHaveAttribute("href", "/guides");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");

    await waitFor(() => {
      expect(screen.getByText("All Systems Operational")).toBeInTheDocument();
    });
  });

  it("validates empty and malformed newsletter emails inline before calling the API", async () => {
    render(<Footer />);

    const input = screen.getByLabelText("Email address");
    const submit = screen.getByRole("button", { name: /subscribe/i });

    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter your email address.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(global.fetch).not.toHaveBeenCalledWith("/api/newsletter", expect.anything());

    fireEvent.change(input, { target: { value: "invalid-email" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.click(submit);
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter a valid email address.");
    expect(global.fetch).not.toHaveBeenCalledWith("/api/newsletter", expect.anything());
  });

  it("submits valid newsletter email and allows resetting from success feedback", async () => {
    render(<Footer />);

    const input = screen.getByLabelText("Email address");
    fireEvent.change(input, { target: { value: "  merchant@bettapay.com  " } });
    fireEvent.click(screen.getByRole("button", { name: /subscribe/i }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/newsletter",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: "merchant@bettapay.com" }),
        })
      );
    });

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(/you're subscribed/i);
    expect(status).toHaveClass("bg-status-ok-bg", "text-status-ok");

    fireEvent.click(screen.getByRole("button", { name: /subscribe another/i }));
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
  });

  it("displays server error feedback when newsletter subscription fails", async () => {
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === "/api/newsletter") {
        return {
          ok: false,
          json: async () => ({ error: "Too many requests. Please try again later." }),
        } as Response;
      }
      return {
        ok: false,
        json: async () => ({}),
      } as Response;
    }) as typeof fetch;

    render(<Footer />);

    fireEvent.change(screen.getByLabelText("Email address"), {
      target: { value: "merchant@bettapay.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /subscribe/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many requests. Please try again later."
    );
  });

  it("updates live status badge tone from /api/status/health and keeps neutral fallback on failure", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        aggregatedAt: "2026-12-18T00:00:00.000Z",
        services: [
          { service: "horizon", label: "Horizon API", status: "healthy" },
          { service: "soroban", label: "Soroban RPC", status: "degraded" },
        ],
      }),
    })) as unknown as typeof fetch;

    const { unmount } = render(<Footer />);

    const statusLink = await screen.findByRole("link", { name: /view system status: partial outage/i });
    expect(statusLink).toHaveClass("bg-status-warn-bg", "text-status-warn", "border-status-warn-border");

    unmount();

    global.fetch = jest.fn(async () => {
      throw new Error("Network unavailable");
    }) as typeof fetch;

    render(<Footer />);
    const fallbackLink = screen.getByRole("link", { name: /view system status: system status/i });
    expect(fallbackLink).toHaveClass("bg-status-neutral-bg", "text-status-neutral");
  });
});
