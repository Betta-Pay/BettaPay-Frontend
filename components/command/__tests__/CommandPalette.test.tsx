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

describe("CommandPalette", () => {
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

  it("groups navigation and action commands visually with accessible group headers", async () => {
    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    expect(await screen.findByRole("group", { name: "Navigation" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Create" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Account" })).toBeInTheDocument();
  });

  it("supports full keyboard navigation across grouped items and displays shortcut keycaps", async () => {
    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    const combobox = await screen.findByRole("combobox");
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(combobox).toHaveAttribute("aria-activedescendant", options[0].id);

    fireEvent.keyDown(combobox, { key: "ArrowDown" });
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    expect(combobox).toHaveAttribute("aria-activedescendant", options[1].id);

    fireEvent.keyDown(combobox, { key: "End" });
    const lastOption = options[options.length - 1];
    expect(lastOption).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(combobox, { key: "Home" });
    expect(options[0]).toHaveAttribute("aria-selected", "true");

    expect(screen.getAllByText("Esc").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Navigate")).toBeInTheDocument();
    expect(screen.getByText("Select")).toBeInTheDocument();

    fireEvent.keyDown(combobox, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows a helpful empty search state and allows clearing the query", async () => {
    render(<CommandPalette role="merchant" />);

    act(() => {
      openCommandPalette();
    });

    const combobox = await screen.findByRole("combobox");
    fireEvent.change(combobox, { target: { value: "zzzznonexistent" } });

    expect(screen.getByText(/no matching commands for/i)).toBeInTheDocument();
    expect(
      screen.getByText(/try searching for a page name, payment action, or account setting/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
  });
});
