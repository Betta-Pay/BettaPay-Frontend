import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminAnchorsPage from "../page";
import { apiClient } from "@/lib/api/axios";
import { toast } from "sonner";

jest.mock("@/lib/api/axios", () => ({
  apiClient: { get: jest.fn(), patch: jest.fn(), put: jest.fn(), delete: jest.fn(), post: jest.fn() },
}));
jest.mock("sonner", () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const api = apiClient as unknown as Record<"get" | "patch" | "put" | "delete" | "post", jest.Mock>;

// An id with characters that would break the path if interpolated raw.
const ANCHOR_ID = "anc/1?x=y#z";

const anchor = {
  id: ANCHOR_ID,
  name: "Cowry",
  code: "cowry",
  currency: "NGN",
  country: "Nigeria",
  flag: "🇳🇬",
  kycLevels: ["basic"],
  settlementTime: "Instant",
  protocols: [],
  websiteUrl: null,
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  health: null,
  stats: null,
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AdminAnchorsPage />
    </QueryClientProvider>,
  );
}

const apiError = (message: string) =>
  Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status: 500, data: { message } },
  });

async function openCreate() {
  await userEvent.click(await screen.findByRole("button", { name: "Add Anchor" }));
  return screen.findByRole("dialog");
}

// Set values in one event: typing each character re-renders the page and is slow on CI.
const fill = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

function fillRequired(dialog: HTMLElement) {
  const set = (id: string, value: string) => fill(dialog.querySelector<HTMLElement>(`#anchor-${id}`)!, value);
  set("name", "Tempo");
  set("code", "tempo");
  set("currency", "eur");
  set("country", "France");
}

beforeEach(() => {
  jest.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: [anchor] } });
  jest.spyOn(window, "confirm").mockReturnValue(true);
});

describe("AdminAnchorsPage mutations (issue #1122)", () => {
  it("URL-encodes the anchor id when toggling", async () => {
    api.patch.mockResolvedValue({ data: {} });
    renderPage();
    await userEvent.click(await screen.findByLabelText("Enable/disable Cowry"));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        `/api/admin/anchors/${encodeURIComponent(ANCHOR_ID)}`,
        { enabled: false },
      ),
    );
  });

  it("URL-encodes the anchor id when deleting", async () => {
    api.delete.mockResolvedValue({ data: {} });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Remove Cowry" }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith("/api/admin/anchors/anc%2F1%3Fx%3Dy%23z"),
    );
  });

  it("shows an error toast when a toggle fails", async () => {
    api.patch.mockRejectedValue(apiError("Anchor is locked"));
    renderPage();
    await userEvent.click(await screen.findByLabelText("Enable/disable Cowry"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to disable anchor", {
        description: "Anchor is locked",
      }),
    );
  });

  it("shows an error toast when a delete fails", async () => {
    api.delete.mockRejectedValue(apiError("Anchor has pending settlements"));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Remove Cowry" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to delete anchor", {
        description: "Anchor has pending settlements",
      }),
    );
  });

  it("shows an error toast when creating an anchor fails", async () => {
    api.post.mockRejectedValue(apiError("Anchor code already exists"));
    renderPage();
    await screen.findByLabelText("Enable/disable Cowry");
    const dialog = await openCreate();
    fillRequired(dialog);
    await userEvent.click(within(dialog).getByRole("button", { name: "Add anchor" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to create anchor", {
        description: "Anchor code already exists",
      }),
    );
  });
});

describe("AdminAnchorsPage dialogs (issue #1297)", () => {
  it("blocks an empty create form with inline errors and focuses the first one", async () => {
    renderPage();
    const dialog = await openCreate();
    await userEvent.click(within(dialog).getByRole("button", { name: "Add anchor" }));
    const name = within(dialog).getByRole("textbox", { name: "Name" });
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Name is required.");
    expect(name).toHaveFocus();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("validates the website, home domain and SEP endpoint, then submits a clean payload", async () => {
    api.post.mockResolvedValue({ data: {} });
    renderPage();
    const dialog = await openCreate();
    fillRequired(dialog);
    const website = within(dialog).getByRole("textbox", { name: "Website URL" });
    const home = within(dialog).getByRole("textbox", { name: "Home domain" });
    const sep24 = within(dialog).getByRole("textbox", { name: "SEP-24 endpoint" });
    fill(website, "http://tempo.eu.com");
    fill(home, "https://tempo.eu.com");
    fill(sep24, "tempo.eu.com/sep24");
    await userEvent.click(within(dialog).getByRole("button", { name: "Add anchor" }));
    expect(website).toHaveAccessibleDescription(/full HTTPS URL/);
    expect(home).toHaveAccessibleDescription(/bare domain/);
    expect(sep24).toHaveAccessibleDescription(/full HTTPS URL/);
    expect(api.post).not.toHaveBeenCalled();

    for (const [el, value] of [
      [website, "https://tempo.eu.com"],
      [home, "tempo.eu.com"],
      [sep24, "https://api.tempo.eu.com/sep24"],
    ] as const) {
      fill(el, value);
    }
    await userEvent.click(within(dialog).getByRole("button", { name: "Add anchor" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/api/admin/anchors",
        expect.objectContaining({
          code: "TEMPO",
          currency: "EUR",
          kycLevels: ["basic"],
          protocols: ["SEP-24"],
          websiteUrl: "https://tempo.eu.com",
          homeDomain: "tempo.eu.com",
          sepEndpoints: { "SEP-24": "https://api.tempo.eu.com/sep24" },
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("inspects an anchor's SEP configuration and edits it from the drawer", async () => {
    api.get.mockResolvedValue({
      data: { data: [{ ...anchor, protocols: ["SEP-24", "SEP-31"], homeDomain: "cowry.example.com", sepEndpoints: { "SEP-24": "https://api.example.com/sep24" } }] },
    });
    api.put.mockResolvedValue({ data: {} });
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "View Cowry details" }));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByRole("link", { name: /stellar\.toml/ })).toHaveAttribute(
      "href",
      "https://cowry.example.com/.well-known/stellar.toml",
    );
    expect(within(drawer).getByRole("link", { name: "https://api.example.com/sep24" })).toBeInTheDocument();
    expect(within(drawer).getByText("Not configured")).toBeInTheDocument(); // SEP-31

    await userEvent.click(within(drawer).getByRole("button", { name: "Edit anchor" }));
    const form = await screen.findByRole("dialog", { name: "Edit Cowry" });
    const name = within(form).getByRole("textbox", { name: "Name" });
    expect(name).toHaveValue("Cowry");
    fill(name, "Cowry Pay");
    await userEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(
        `/api/admin/anchors/${encodeURIComponent(ANCHOR_ID)}`,
        expect.objectContaining({ name: "Cowry Pay", homeDomain: "cowry.example.com" }),
      ),
    );
  });
});

describe("AdminAnchorsPage health matrix (issue #1296)", () => {
  const health = (status: string, latencyMs: number | null) => ({
    anchorId: status,
    status,
    latencyMs,
    checkedAt: "2026-01-01T00:00:00.000Z",
  });

  it("labels every health state and summarises the KPIs", async () => {
    api.get.mockResolvedValue({
      data: {
        data: [
          { ...anchor, id: "1", name: "A", health: health("healthy", 120) },
          { ...anchor, id: "2", name: "B", health: health("degraded", 900) },
          { ...anchor, id: "3", name: "C", health: health("unreachable", null) },
          { ...anchor, id: "4", name: "D", health: null },
        ],
      },
    });
    renderPage();
    const table = within(await screen.findByRole("table"));
    for (const label of ["Healthy", "Degraded", "Unreachable", "Unchecked", "120ms"]) {
      expect(table.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("3 need attention")).toBeInTheDocument();
  });

  it("renders a dash, not an escape sequence, when there are no settlements", async () => {
    renderPage();
    const table = within(await screen.findByRole("table"));
    expect(table.getAllByText("—")).toHaveLength(2);
    expect(table.queryByText(/u2014/)).not.toBeInTheDocument();
  });

  it("toggling an anchor does not open its details", async () => {
    api.patch.mockResolvedValue({ data: {} });
    renderPage();
    await userEvent.click(await screen.findByLabelText("Enable/disable Cowry"));
    await waitFor(() => expect(api.patch).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
