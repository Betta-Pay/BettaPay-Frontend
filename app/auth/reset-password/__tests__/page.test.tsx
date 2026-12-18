import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("@/components/ui/button", () => jest.requireActual("@/components/ui/button"));
jest.mock("@/components/ui/input", () => jest.requireActual("@/components/ui/input"));

import ResetPasswordPage from "../page";

let mockToken: string | null = "reset-token-123";

jest.mock("next/navigation", () => ({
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

describe("ResetPasswordPage", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockToken = "reset-token-123";
    global.fetch = jest.fn();
  });

  it("renders invalid link screen when reset token is missing", () => {
    mockToken = null;

    render(<ResetPasswordPage />);

    expect(screen.getByText("Invalid link")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Invalid reset link" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Reset your password/i })
    ).toHaveAttribute("href", "/auth/forgot-password");
  });

  it("updates password requirement checkmarks live as requirements are met", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    expect(screen.getByTestId("requirements-count")).toHaveTextContent("0/5 met");

    const newPasswordInput = screen.getByLabelText("New password");
    await user.type(newPasswordInput, "abc");
    expect(screen.getByTestId("requirements-count")).toHaveTextContent("1/5 met");

    await user.clear(newPasswordInput);
    await user.type(newPasswordInput, "Abcdef1!");

    expect(screen.getByTestId("requirements-count")).toHaveTextContent("5/5 met");
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(5);
    for (const item of items) {
      expect(item).toHaveAttribute("data-met", "true");
    }
  });

  it("submits a valid password reset and shows success state", async () => {
    const user = userEvent.setup();
    (global.fetch as jest.Mock).mockResolvedValueOnce(json(200, { ok: true }));

    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "StrongPass1!");
    await user.type(screen.getByLabelText("Confirm password"), "StrongPass1!");
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    await waitFor(() => {
      expect(screen.getByText("Password updated")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", { name: "Password reset successful" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Sign in/i })).toHaveAttribute(
      "href",
      "/auth/login"
    );
  });

  it("shows expired token alert with link to request a new reset email on 410", async () => {
    const user = userEvent.setup();
    (global.fetch as jest.Mock).mockResolvedValueOnce(json(410, {}));

    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText("New password"), "StrongPass1!");
    await user.type(screen.getByLabelText("Confirm password"), "StrongPass1!");
    await user.click(screen.getByRole("button", { name: "Reset password" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/expired/i);
    expect(
      screen.getByRole("link", { name: /Reset your password/i })
    ).toHaveAttribute("href", "/auth/forgot-password");
  });
});
