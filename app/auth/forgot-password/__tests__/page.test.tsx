import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/components/ui/button", () => jest.requireActual("@/components/ui/button"));
jest.mock("@/components/ui/input", () => jest.requireActual("@/components/ui/input"));

import ForgotPasswordPage from "../page";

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

describe("ForgotPasswordPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  it("shows inline validation error when submitted with an invalid email", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Please enter a valid email address."
    );
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("renders email-sent confirmation card with submitted email and recovery actions", async () => {
    const user = userEvent.setup();
    (global.fetch as jest.Mock).mockResolvedValueOnce(json(200, { ok: true }));

    render(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), " Merchant@BettaPay.com ");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() => {
      expect(screen.getByText("Email sent")).toBeInTheDocument();
    });

    expect(
      screen.getByRole("heading", { name: "Check your inbox" })
    ).toBeInTheDocument();
    expect(screen.getByText("merchant@bettapay.com")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to sign in/i })).toHaveAttribute(
      "href",
      "/auth/login"
    );

    await user.click(screen.getByRole("button", { name: /Use a different email/i }));
    expect(
      screen.getByRole("heading", { name: "Reset your password" })
    ).toBeInTheDocument();
  });

  it("surfaces rate limit error on 429 response", async () => {
    const user = userEvent.setup();
    (global.fetch as jest.Mock).mockResolvedValueOnce(json(429, {}));

    render(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), "merchant@bettapay.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Too many attempts/i
    );
  });
});
