import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { LayoutDashboard, Settings as SettingsIcon } from "lucide-react";
import { MobileNavDrawer } from "../MobileNavDrawer";

let mockPathname = "/en/dashboard";
const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({
    children,
    href,
    ...props
  }: React.PropsWithChildren<{ href: string } & Record<string, unknown>>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

jest.mock("@/lib/store/authStore", () => ({
  useAuthStore: (
    selector: (s: {
      user: { name: string; email: string; avatarUrl?: string } | null;
    }) => unknown
  ) =>
    selector({
      user: { name: "Ada Lovelace", email: "ada@bettapay.io" },
    }),
}));

const mockSetNetwork = jest.fn();
let mockNetwork: "testnet" | "public" = "testnet";
jest.mock("@/lib/store/walletStore", () => ({
  useWalletStore: (
    selector: (s: {
      network: "testnet" | "public";
      setNetwork: typeof mockSetNetwork;
    }) => unknown
  ) => selector({ network: mockNetwork, setNetwork: mockSetNetwork }),
}));

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

jest.mock("@/components/i18n/LanguageSelector", () => ({
  LanguageSelector: () => <div data-testid="language-selector">LanguageSelector</div>,
}));

const navItems = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

describe("MobileNavDrawer", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = "/en/dashboard";
    mockNetwork = "testnet";
  });

  it("renders a single default user profile footer with Lucide Settings icon when userFooter prop is omitted", () => {
    const { container } = render(
      <MobileNavDrawer isOpen={true} onClose={jest.fn()} navItems={navItems} />
    );

    const footers = screen.getAllByTestId("drawer-user-footer");
    expect(footers).toHaveLength(1);
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("ada@bettapay.io")).toBeInTheDocument();

    const settingsLinks = screen.getAllByRole("link", { name: "Settings" });
    expect(settingsLinks.length).toBeGreaterThanOrEqual(2);
    // All icons inside the drawer should be Lucide icons (lucide class), no raw hand-authored paths
    const svgs = container.querySelectorAll("svg");
    svgs.forEach((svg) => {
      expect(svg.className.baseVal || svg.getAttribute("class") || "").toContain("lucide");
    });
  });

  it("renders only the custom userFooter when provided instead of duplicating UserProfileFooter", () => {
    render(
      <MobileNavDrawer
        isOpen={true}
        onClose={jest.fn()}
        navItems={navItems}
        userFooter={<div>Custom Merchant Footer</div>}
      />
    );

    const footers = screen.getAllByTestId("drawer-user-footer");
    expect(footers).toHaveLength(1);
    expect(screen.getByText("Custom Merchant Footer")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
  });

  it("includes network and language switchers inside the drawer", () => {
    render(<MobileNavDrawer isOpen={true} onClose={jest.fn()} navItems={navItems} />);

    expect(screen.getByTestId("language-selector")).toBeInTheDocument();
    const networkGroup = screen.getByRole("group", { name: "Stellar network environment" });
    expect(networkGroup).toBeInTheDocument();

    const mainnetBtn = screen.getByRole("button", { name: "Mainnet" });
    fireEvent.click(mainnetBtn);
    expect(mockSetNetwork).toHaveBeenCalledWith("public");
  });

  it("highlights active nav item with locale-stripped pathname and does not auto-close on open", () => {
    const onClose = jest.fn();
    render(<MobileNavDrawer isOpen={true} onClose={onClose} navItems={navItems} />);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("aria-current", "page");
  });
});
