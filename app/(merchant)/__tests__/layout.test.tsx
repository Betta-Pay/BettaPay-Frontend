import React from "react";
import { render, screen } from "@testing-library/react";
import MerchantLayout from "../layout";

let mockNetwork: "testnet" | "public" = "testnet";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("@/lib/store/walletStore", () => ({
  useWalletStore: (selector: (s: { network: "testnet" | "public" }) => unknown) =>
    selector({ network: mockNetwork }),
}));

jest.mock("@/lib/store/authStore", () => ({
  useAuthStore: (selector: (s: { isAuthenticated: boolean; logout: () => void }) => unknown) =>
    selector({ isAuthenticated: false, logout: jest.fn() }),
}));

jest.mock("@/lib/hooks/useSessionTimeout", () => ({
  useSessionTimeout: () => ({
    showWarning: false,
    secondsRemaining: 0,
    isExtending: false,
    extendSession: jest.fn(),
  }),
}));

jest.mock("@/components/layout/MerchantSidebar", () => ({
  MerchantSidebar: () => <aside data-testid="merchant-sidebar" />,
}));
jest.mock("@/components/layout/MobileNavDrawer", () => ({
  MobileNavDrawer: () => null,
}));
jest.mock("@/components/layout/Topbar", () => ({
  Topbar: () => <div data-testid="topbar" />,
}));
jest.mock("@/components/layout/MobileBottomNav", () => ({
  MobileBottomNav: () => null,
}));
jest.mock("@/components/layout/ThemePreferenceSync", () => ({
  ThemePreferenceSync: () => null,
}));
jest.mock("@/components/shared", () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  ErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
jest.mock("@/components/onboarding/OnboardingWizard", () => ({
  OnboardingWizard: () => null,
}));
jest.mock("@/components/SessionTimeoutModal", () => ({
  SessionTimeoutModal: () => null,
}));
jest.mock("@/components/command/CommandPalette", () => ({
  CommandPalette: () => null,
}));

describe("MerchantLayout", () => {
  beforeEach(() => {
    mockNetwork = "testnet";
  });

  it("renders a semantic amber Testnet environment ribbon when on testnet", () => {
    render(
      <MerchantLayout>
        <div>Dashboard Content</div>
      </MerchantLayout>
    );

    const banner = screen.getByRole("status");
    expect(banner).toHaveTextContent(/you are on stellar testnet/i);
    expect(banner).toHaveClass("bg-status-warn-bg", "text-status-warn", "border-status-warn-border");
    expect(banner.className).not.toContain("bg-yellow-400");
  });

  it("hides the Testnet ribbon on mainnet and standardizes main-content padding", () => {
    mockNetwork = "public";
    render(
      <MerchantLayout>
        <div>Dashboard Content</div>
      </MerchantLayout>
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main.firstElementChild).toHaveClass("px-4", "sm:px-6", "lg:px-8");
  });
});
