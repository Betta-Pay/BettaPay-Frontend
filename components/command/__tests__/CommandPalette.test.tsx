import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { CommandPalette } from "../CommandPalette";
import { openCommandPalette } from "@/lib/command/open";
import { ROUTES } from "@/lib/navigation/routes";

const mockPush = jest.fn();
let mockPathname = "/en/dashboard";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
}));

const mockLogout = jest.fn<Promise<{ serverInvalidated: boolean }>, []>();
jest.mock("@/lib/store/authStore", () => ({
  useAuthStore: (selector: (s: { logout: typeof mockLogout }) => unknown) =>
    selector({ logout: mockLogout }),
}));

const mockSetNetwork = jest.fn();
jest.mock("@/lib/store/walletStore", () => ({
  useWalletStore: (
    selector: (s: { network: "testnet" | "public"; setNetwork: typeof mockSetNetwork }) => unknown,
  ) => selector({ network: "testnet", setNetwork: mockSetNetwork }),
}));

describe("CommandPalette logout behavior", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = jest.fn();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    mockPathname = "/en/dashboard";
    mockLogout.mockResolvedValue({ serverInvalidated: true });
  });

  it("awaits logout() completion before navigating to login", async () => {
    let resolveLogout!: (val: { serverInvalidated: boolean }) => void;
    mockLogout.mockReturnValue(
      new Promise((resolve) => {
        resolveLogout = resolve;
      }),
    );

    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    const logoutOption = await screen.findByRole("option", { name: /log out/i });
    fireEvent.click(logoutOption);

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();

    await act(async () => {
      resolveLogout({ serverInvalidated: true });
    });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(`/en${ROUTES.LOGIN}`);
    });
  });

  it("preserves the active locale prefix on logout redirect", async () => {
    mockPathname = "/fr/payments";
    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    const logoutOption = await screen.findByRole("option", { name: /log out/i });
    fireEvent.click(logoutOption);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(`/fr${ROUTES.LOGIN}`);
    });
  });

  it("falls back to unprefixed login route when no locale prefix is active", async () => {
    mockPathname = "/dashboard";
    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    const logoutOption = await screen.findByRole("option", { name: /log out/i });
    fireEvent.click(logoutOption);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(ROUTES.LOGIN);
    });
  });
});
