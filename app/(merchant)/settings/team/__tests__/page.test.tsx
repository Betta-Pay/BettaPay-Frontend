import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TeamSettingsPage from "../page";

const mockInvite = jest.fn();
const mockRemove = jest.fn();
const mockNotify = { success: jest.fn(), error: jest.fn() };

jest.mock("@/lib/store/authStore", () => ({
  useAuthStore: (selector: (s: unknown) => unknown) => selector({ user: { id: "u1" } }),
}));
jest.mock("@/lib/hooks/useNotify", () => ({ useNotify: () => mockNotify }));
jest.mock("@/lib/hooks/useMerchantTeam", () => ({
  useMerchantTeam: () => ({
    members: [
      { id: "m1", email: "owner@acme.test", role: "owner", status: "active", invitedAt: "2026-01-01" },
      { id: "m2", email: "dev@acme.test", role: "developer", status: "active", invitedAt: "2026-01-01" },
    ],
    audit: [],
    loading: false,
    error: null,
    invite: mockInvite,
    setRole: jest.fn(),
    remove: mockRemove,
  }),
}));

describe("TeamSettingsPage", () => {
  beforeEach(() => jest.clearAllMocks());

  it("invites by email with the default role", async () => {
    const user = userEvent.setup();
    render(<TeamSettingsPage />);
    await user.type(screen.getByLabelText(/^Email/), "new@acme.test");
    await user.click(screen.getByRole("button", { name: "Invite" }));
    expect(mockInvite).toHaveBeenCalledWith("new@acme.test", "viewer");
  });

  it("shows invite failures next to the email field", async () => {
    mockInvite.mockRejectedValueOnce(new Error("Already a member"));
    const user = userEvent.setup();
    render(<TeamSettingsPage />);
    await user.type(screen.getByLabelText(/^Email/), "dev@acme.test");
    await user.click(screen.getByRole("button", { name: "Invite" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Already a member");
  });

  it("shows role labels and protects the owner", () => {
    render(<TeamSettingsPage />);
    expect(screen.getByRole("combobox", { name: "Role for dev@acme.test" })).toHaveTextContent(
      "Developer",
    );
    expect(screen.queryByRole("button", { name: "Remove owner@acme.test" })).not.toBeInTheDocument();
  });

  it("removes a member only after confirmation and reports failures", async () => {
    mockRemove.mockRejectedValueOnce(new Error("Request failed (500)"));
    const user = userEvent.setup();
    render(<TeamSettingsPage />);
    await user.click(screen.getByRole("button", { name: "Remove dev@acme.test" }));
    expect(mockRemove).not.toHaveBeenCalled();
    await user.click(await screen.findByRole("button", { name: "Remove member" }));
    expect(mockRemove).toHaveBeenCalledWith("m2");
    await waitFor(() => expect(mockNotify.error).toHaveBeenCalledWith("Request failed (500)"));
  });
});
