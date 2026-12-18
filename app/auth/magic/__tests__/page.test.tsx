import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/components/ui/button", () => jest.requireActual("@/components/ui/button"));
jest.mock("@/components/ui/input", () => jest.requireActual("@/components/ui/input"));

import MagicLinkCallbackPage from "../page";

const mockReplace = jest.fn();
let mockToken: string | null = "valid-magic-token";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  useSearchParams: () => ({
    get: (key: string) => (key === "token" ? mockToken : null),
  }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    className,
  }: React.PropsWithChildren<{ href: string; className?: string }>) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const json = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe("MagicLinkCallbackPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "valid-magic-token";
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("renders the verifying loading state while the token request is pending", () => {
    (global.fetch as jest.Mock).mockReturnValue(new Promise(() => {}));

    render(<MagicLinkCallbackPage />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("Verifying link")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Signing you in" })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Verifying magic link" })).toBeInTheDocument();
  });

  it("renders the verified redirect card and navigates after verification succeeds", async () => {
    jest.useFakeTimers();
    (global.fetch as jest.Mock).mockResolvedValueOnce(
      json(200, { ok: true, redirectTo: "/dashboard" })
    );

    render(<MagicLinkCallbackPage />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "You're signed in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue to dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );

    act(() => {
      jest.advanceTimersByTime(900);
    });

    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("renders the expired token error card with Request New Link CTA", async () => {
    const user = userEvent.setup();
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(
        json(410, {
          ok: false,
          error: "expired",
          message: "This sign-in link has expired. Request a new one.",
        })
      )
      .mockResolvedValueOnce(json(200, { ok: true, expiresInSeconds: 900 }));

    render(<MagicLinkCallbackPage />);

    expect(await screen.findByText("Link expired")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "This magic link has expired" })
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This sign-in link has expired. Request a new one."
    );

    const requestButton = screen.getByRole("button", { name: "Request New Link" });
    expect(requestButton).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email address"), "merchant@bettapay.com");
    await user.click(requestButton);

    await waitFor(() => {
      expect(screen.getByText("Check your inbox")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /Back to sign in/i })).toHaveAttribute(
      "href",
      "/auth/login"
    );
  });

  it("renders an invalid-link card when the token query parameter is missing", async () => {
    mockToken = null;

    render(<MagicLinkCallbackPage />);

    expect(await screen.findByText("Invalid link")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sign-in link not valid" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request New Link" })).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("renders the already-used card when the token was replayed", async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce(
      json(410, {
        ok: false,
        error: "used",
        message: "This sign-in link has already been used. Request a new one.",
      })
    );

    render(<MagicLinkCallbackPage />);

    expect(await screen.findByText("Already used")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "This link was already used" })
    ).toBeInTheDocument();
  });
});
