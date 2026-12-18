import React from "react";
import { render, screen } from "@testing-library/react";
import AuthLayout from "../layout";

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

jest.mock("next/image", () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span data-testid="brand-logo" aria-label={alt} />,
}));

jest.mock("@/components/layout/ThemeToggle", () => ({
  ThemeToggle: () => <button type="button" data-testid="theme-toggle">Theme</button>,
}));

jest.mock("@/components/i18n/LanguageSelector", () => ({
  LanguageSelector: () => <div data-testid="language-selector">Language</div>,
}));

describe("AuthLayout", () => {
  it("renders a cohesive shell with BettaPay wordmark header, theme/language toggles, and card container", () => {
    const { container } = render(
      <AuthLayout>
        <div data-testid="auth-child">Sign in form</div>
      </AuthLayout>
    );

    const header = screen.getByRole("banner");
    expect(header).toBeInTheDocument();

    const homeLink = screen.getByRole("link", { name: /bettapay/i });
    expect(homeLink).toHaveAttribute("href", "/");

    expect(screen.getByTestId("language-selector")).toBeInTheDocument();
    expect(screen.getByTestId("theme-toggle")).toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveClass("px-4", "sm:px-6");

    const card = container.querySelector('[data-slot="card"]');
    expect(card).toBeInTheDocument();
    expect(screen.getByTestId("auth-child")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute(
      "href",
      "/terms"
    );
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute(
      "href",
      "/privacy"
    );

    const decorativeBackdrop = container.querySelector('[aria-hidden="true"]');
    expect(decorativeBackdrop).toBeInTheDocument();
  });
});
