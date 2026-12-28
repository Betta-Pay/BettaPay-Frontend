import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AdminBatchesPage from "../page";
import { FALLBACK_ASSETS, fetchBatches } from "@/lib/batches/fetchBatches";
import { detailBatch, summarizeBatch } from "@/lib/batches/derive";
import { getBatchStore, membersOf, resetBatchStore } from "@/lib/batches/store";

let params = new URLSearchParams();
const replace = jest.fn((url: string) => {
  params = new URLSearchParams(url.split("?")[1] ?? "");
});
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/batches",
  useSearchParams: () => params,
}));

const mockEnabledAssets: { data: { code: string }[] | undefined } = { data: undefined };
jest.mock("@/lib/assets/hooks", () => ({
  useEnabledAssets: () => mockEnabledAssets,
}));

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

function wire() {
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://x");
    const store = getBatchStore();
    const m = url.pathname.match(/^\/api\/admin\/batches\/(.+)$/);
    if (m) {
      const b = store.batches.find((x) => x.id === m[1])!;
      return ok({ data: detailBatch(b, membersOf(b.id)) });
    }
    const data = store.batches.map((b) => summarizeBatch(b, membersOf(b.id)));
    return ok({ data, total: data.length, nextCursor: null });
  }) as unknown as typeof fetch;
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminBatchesPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  params = new URLSearchParams();
  replace.mockClear();
  resetBatchStore();
  mockEnabledAssets.data = undefined;
  wire();
});

describe("AdminBatchesPage", () => {
  it("lists batches with derived status", async () => {
    renderPage();
    const row = (await screen.findByRole("button", { name: "Open batch bat_proc" })).closest("tr")!;
    expect(within(row).getByText("Processing")).toBeInTheDocument();
    const done = screen.getByRole("button", { name: "Open batch bat_mixed" }).closest("tr")!;
    expect(within(done).getByText("Completed with failures")).toBeInTheDocument();
  });

  it("opens detail from the row and writes ?batch= to the URL", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Open batch bat_retry" }));
    expect(replace).toHaveBeenCalledWith("/batches?batch=bat_retry");
  });

  it("deep link shows the superseded retry chain and member links", async () => {
    params = new URLSearchParams("batch=bat_retry");
    renderPage();
    const chains = await screen.findByTestId("retry-chains");
    const chain = within(chains).getByRole("list", { name: "Retry chain" });
    const ids = within(chain).getAllByText(/^stl_/).map((e) => e.textContent);
    expect(ids).toEqual(["stl_a1", "stl_a2", "stl_a3"]);
    expect(within(chain).getAllByText("superseded")).toHaveLength(2);
    expect(within(chain).getByText("retry 2")).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "stl_a1" });
    expect(link).toHaveAttribute("href", "/admin/transactions?settlement=stl_a1");
    const row = link.closest("tr")!;
    expect(within(row).getByText(/Superseded by/)).toHaveTextContent("stl_a2");
    expect(screen.getByRole("list", { name: "Batch progress" })).toBeInTheDocument();
  });

  it("forwards React Query's abort signal to fetch (issue #1121)", async () => {
    renderPage();
    await screen.findByRole("button", { name: "Open batch bat_proc" });
    const [, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("fetchBatches passes the given signal through", async () => {
    const controller = new AbortController();
    await fetchBatches({ asset: "", status: "", cursor: null }, { signal: controller.signal });
    expect((global.fetch as jest.Mock).mock.calls[0][1].signal).toBe(controller.signal);
  });

  it("lists live enabled assets in the asset filter", async () => {
    mockEnabledAssets.data = [{ code: "USDC" }, { code: "EURC" }, { code: "NGNC" }];
    renderPage();
    const select = await screen.findByRole("combobox", { name: /Asset/ });
    await userEvent.click(select);
    const options = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(options).toEqual(["All assets", "USDC", "EURC", "NGNC"]);
  });

  it("falls back to the default asset list while live assets are unavailable", async () => {
    renderPage();
    const select = await screen.findByRole("combobox", { name: /Asset/ });
    await userEvent.click(select);
    const options = (await screen.findAllByRole("option")).map((o) => o.textContent);
    expect(options).toEqual(["All assets", ...FALLBACK_ASSETS]);
  });

  it("sends the chosen status, resets to page 1, and can be cleared", async () => {
    renderPage();
    await screen.findByRole("button", { name: "Open batch bat_proc" });
    await userEvent.click(screen.getByRole("combobox", { name: "Status" }));
    await userEvent.click(await screen.findByRole("option", { name: "Completed with failures" }));
    const lastUrl = () => new URL(String((global.fetch as jest.Mock).mock.calls.at(-1)![0]), "http://x");
    await waitFor(() => expect(lastUrl().searchParams.get("status")).toBe("completed_with_failures"));
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("Completed with failures");

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent("All statuses");
  });

  it("pages with the cursor and blocks Next until the new page arrives", async () => {
    const store = getBatchStore();
    const data = store.batches.map((b) => summarizeBatch(b, membersOf(b.id)));
    let resolvePage2: ((v: unknown) => void) | undefined;
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce(ok({ data: [data[0]], total: 2, nextCursor: "CUR1" }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolvePage2 = resolve; }));
    global.fetch = fetchMock as unknown as typeof fetch;
    renderPage();

    const nav = await screen.findByRole("navigation", { name: "Pagination" });
    expect(within(nav).getByRole("status")).toHaveTextContent("2 batches · Page 1");
    expect(within(nav).getByRole("button", { name: "Previous" })).toBeDisabled();

    await userEvent.click(within(nav).getByRole("button", { name: "Next" }));
    expect(String(fetchMock.mock.calls[1][0])).toContain("cursor=CUR1");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();

    await act(async () => { resolvePage2!(ok({ data: [data[1]], total: 2, nextCursor: null })); });
    expect(await screen.findByRole("button", { name: `Open batch ${data[1].id}` })).toBeInTheDocument();
    expect(screen.getByText(/Page 2/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeEnabled();
  });
});
