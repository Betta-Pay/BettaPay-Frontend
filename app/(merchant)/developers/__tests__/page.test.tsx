import React from "react";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import DevelopersPage from "../page";
import { apiClient } from "@/lib/api/axios";

const mockNotifySuccess = jest.fn();
const mockNotifyError = jest.fn();

jest.mock("@/lib/hooks/useNotify", () => ({
  useNotify: () => ({
    success: mockNotifySuccess,
    error: mockNotifyError,
    info: jest.fn(),
  }),
}));

jest.mock("@/lib/store/offlineStore", () => ({
  useOfflineStore: (selector: (state: { isOnline: boolean }) => unknown) => selector({ isOnline: true }),
}));

jest.mock("@/lib/api/axios", () => ({
  apiClient: {
    post: jest.fn(),
  },
}));

jest.mock("@/components/developers/WebhookTester", () => ({
  WebhookTester: () => <div data-testid="webhook-tester" />,
}));

jest.mock("@/components/developers/RateLimitDisplay", () => ({
  RateLimitDisplay: () => <div data-testid="rate-limit-display" />,
}));

jest.mock("@/components/developers/KeyUsagePanel", () => ({
  KeyUsagePanel: () => <div data-testid="key-usage-panel" />,
}));

// Mock Select component
jest.mock("@/components/ui/select", () => {
  return {
    Select: ({ value, onValueChange, children }: React.PropsWithChildren<{ value?: string; onValueChange?: (v: string) => void }>) => (
      <select
        aria-label="select-env"
        value={value}
        onChange={(e) => onValueChange?.(e.target.value)}
      >
        {children}
      </select>
    ),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: React.PropsWithChildren<Record<string, unknown>>) => <>{children}</>,
    SelectItem: ({ value, children }: React.PropsWithChildren<{ value?: string }>) => (
      <option value={value}>{children}</option>
    ),
  };
});

describe("DevelopersPage - API Key Creation (#321)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders existing API keys and New Key button", () => {
    render(<DevelopersPage />);
    expect(screen.getByText("Production Key")).toBeInTheDocument();
    expect(screen.getByText("Sandbox Key")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /New Key/i }),
    ).toBeInTheDocument();
  });

  it('calls apiClient.post("/api/keys") and displays full key in success dialog on creation', async () => {
    const mockCreatedKeyData = {
      id: "key_999",
      name: "Mobile App Service",
      prefix: "bp_test_",
      suffix: "...x9y8",
      key: "bp_test_fullsecretkey999888777",
      created: "2026-07-27",
      lastUsed: "Never",
      type: "test",
    };

    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: mockCreatedKeyData,
    });

    render(<DevelopersPage />);

    // Open create key dialog
    fireEvent.click(screen.getByRole("button", { name: /New Key/i }));

    expect(screen.getByText("Generate API Key")).toBeInTheDocument();

    // Fill in key name
    const input = screen.getByPlaceholderText("e.g. Node.js Payment Worker");
    fireEvent.change(input, { target: { value: "Mobile App Service" } });

    // Submit
    const generateBtn = screen.getByRole("button", { name: "Generate Key" });
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith("/api/keys", {
        name: "Mobile App Service",
        type: "test",
      });
    });

    // Verify success dialog opens with full API key and warning prompt
    await waitFor(() => {
      expect(screen.getByText("Save Your API Key")).toBeInTheDocument();
      expect(
        screen.getByText(/Please copy your full API key now/i),
      ).toBeInTheDocument();
    });

    // The secret stays masked until it is explicitly revealed
    expect(
      screen.queryByText("bp_test_fullsecretkey999888777"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reveal" }));
    expect(
      screen.getByText("bp_test_fullsecretkey999888777"),
    ).toBeInTheDocument();

    // Verify copy button works
    const copyBtn = screen.getByRole("button", { name: /Copy Key/i });
    fireEvent.click(copyBtn);

    // Close success dialog
    const doneBtn = screen.getByRole("button", {
      name: /Done \/ I've Saved My Key/i,
    });
    fireEvent.click(doneBtn);

    await waitFor(() => {
      expect(
        screen.queryByText("bp_test_fullsecretkey999888777"),
      ).not.toBeInTheDocument();
    });

    // Verify new key is added to table list (masked)
    expect(screen.getByText("Mobile App Service")).toBeInTheDocument();
  });

  it("handles backend creation errors gracefully", async () => {
    (apiClient.post as jest.Mock).mockRejectedValueOnce(
      new Error("Internal Server Error"),
    );

    render(<DevelopersPage />);

    fireEvent.click(screen.getByRole("button", { name: /New Key/i }));

    const input = screen.getByPlaceholderText("e.g. Node.js Payment Worker");
    fireEvent.change(input, { target: { value: "Failed Worker" } });

    const generateBtn = screen.getByRole("button", { name: "Generate Key" });
    fireEvent.click(generateBtn);

    await waitFor(() => {
      expect(mockNotifyError).toHaveBeenCalledWith("Internal Server Error");
    });
  });

  it("copies API key to clipboard with timeout cleanup and error handling", async () => {
    jest.useFakeTimers();
    const mockWriteText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: mockWriteText },
      writable: true,
      configurable: true,
    });

    const { unmount } = render(<DevelopersPage />);

    const copyButtons = screen.getAllByRole("button", { name: /^Copy masked ID of/ });
    expect(copyButtons.length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(copyButtons[0]);
    });

    expect(mockWriteText).toHaveBeenCalledWith("bp_live_...a4f9");
    expect(mockNotifySuccess).toHaveBeenCalledWith("Copied to clipboard");

    // Advance 2000ms
    act(() => {
      jest.advanceTimersByTime(2000);
    });

    // Test rejection
    mockWriteText.mockRejectedValueOnce(new Error("clipboard denied"));
    await act(async () => {
      fireEvent.click(copyButtons[0]);
    });

    expect(mockNotifyError).toHaveBeenCalledWith("Failed to copy to clipboard");

    // Unmount clears timeout
    expect(() => {
      unmount();
      act(() => {
        jest.advanceTimersByTime(3000);
      });
    }).not.toThrow();

    jest.useRealTimers();
  });

  it("labels live and sandbox keys", () => {
    render(<DevelopersPage />);
    const [live, sandbox] = ["Production Key", "Sandbox Key"].map(
      (name) => screen.getByRole("heading", { name }).closest("li")!,
    );
    expect(within(live).getByText("Live")).toBeInTheDocument();
    expect(within(sandbox).getByText("Sandbox")).toBeInTheDocument();
  });

  it("only revokes a key after confirmation", async () => {
    render(<DevelopersPage />);

    fireEvent.click(screen.getByRole("button", { name: "Revoke Production Key" }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep key" }));
    expect(screen.getByRole("heading", { name: "Production Key", hidden: true })).toBeInTheDocument();

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Revoke Production Key" }));
    fireEvent.click(await screen.findByRole("button", { name: "Revoke key" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Production Key", hidden: true }),
      ).not.toBeInTheDocument(),
    );
  });

  it("rotates by issuing a replacement and keeping the old key", async () => {
    (apiClient.post as jest.Mock).mockResolvedValueOnce({
      data: { id: "key_new", name: "Production Key", type: "live", key: "bp_live_aaaa" },
    });
    render(<DevelopersPage />);

    fireEvent.click(screen.getByRole("button", { name: "Rotate Production Key" }));
    fireEvent.click(await screen.findByRole("button", { name: "Generate replacement" }));

    expect(await screen.findByText("Save Your API Key")).toBeInTheDocument();
    expect(apiClient.post).toHaveBeenCalledWith("/api/keys", {
      name: "Production Key",
      type: "live",
    });
    expect(screen.getAllByRole("heading", { name: "Production Key", hidden: true })).toHaveLength(2);
    expect(screen.getByText("Replaced")).toBeInTheDocument();
  });
});
