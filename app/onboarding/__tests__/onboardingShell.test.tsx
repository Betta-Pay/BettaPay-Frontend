import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OnboardingPage from "../page";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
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

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

jest.mock("@/lib/store/authStore", () => ({
  useAuthStore: () => ({ user: { id: "m_1", role: "merchant" } }),
}));

jest.mock("@/lib/api/axios", () => ({
  apiClient: {
    get: jest.fn().mockResolvedValue({ data: { rates: [] } }),
    patch: jest.fn().mockResolvedValue({ data: {} }),
  },
}));

describe("OnboardingPage shell, autosave badge, and sticky navigation", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders autosave badge that updates to Draft saved after field input", async () => {
    const user = userEvent.setup();
    render(<OnboardingPage />);

    const badge = screen.getByTestId("autosave-badge");
    expect(badge).toHaveTextContent("Autosave on");

    await user.type(screen.getByLabelText("Business name"), "Acme Corp");

    expect(screen.getByTestId("autosave-badge")).toHaveTextContent("Draft saved");
  });

  it("renders sticky navigation controls and responsive Stepper header", () => {
    render(<OnboardingPage />);

    const stickyNav = screen.getByTestId("onboarding-sticky-nav");
    expect(stickyNav).toHaveClass("sticky", "bottom-0");
    expect(screen.getByRole("button", { name: /Continue/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Complete later/i })).toBeInTheDocument();
    expect(screen.getByTestId("stepper-mobile-summary")).toHaveTextContent("Step 1 of 6");
  });
});
