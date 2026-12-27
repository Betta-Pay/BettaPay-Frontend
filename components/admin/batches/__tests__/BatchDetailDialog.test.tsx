import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { BatchDetailDialog } from "../BatchDetailDialog";
import type { BatchDetail } from "@/lib/batches/types";

function renderDialog(batchId = "batch_1") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BatchDetailDialog batchId={batchId} onClose={jest.fn()} />
    </QueryClientProvider>,
  );
}

const mockBatchWithFailuresAndRetries: BatchDetail = {
  id: "batch_1",
  asset: "USDC",
  totalCount: 2,
  totalGross: "300.00",
  totalFees: "6.00",
  totalNet: "294.00",
  createdAt: "2026-12-20T10:00:00.000Z",
  processedAt: "2026-12-20T10:05:00.000Z",
  status: "completed_with_failures",
  counts: {
    pending: 0,
    processing: 0,
    completed: 1,
    failed: 1,
  },
  memberCount: 3,
  timeline: [
    { key: "created", label: "Batch created", at: "2026-12-20T10:00:00.000Z" },
    { key: "processed", label: "Batch processed", at: "2026-12-20T10:05:00.000Z" },
  ],
  members: [
    {
      id: "stl_orig",
      merchantId: "m_1",
      totalAmount: "100.00",
      grossAmount: "100.00",
      feeAmount: "2.00",
      netAmount: "98.00",
      feeBps: 200,
      asset: "USDC",
      status: "failed",
      batchId: "batch_1",
      initiatedAt: "2026-12-20T10:01:00.000Z",
      completedAt: null,
      supersededById: "stl_retry1",
      superseded: true,
      chain: ["stl_orig", "stl_retry1"],
    },
    {
      id: "stl_retry1",
      merchantId: "m_1",
      totalAmount: "100.00",
      grossAmount: "100.00",
      feeAmount: "2.00",
      netAmount: "98.00",
      feeBps: 200,
      asset: "USDC",
      status: "completed",
      batchId: "batch_1",
      initiatedAt: "2026-12-20T10:02:00.000Z",
      completedAt: "2026-12-20T10:03:00.000Z",
      supersededById: null,
      superseded: false,
      chain: ["stl_orig", "stl_retry1"],
    },
    {
      id: "stl_fail",
      merchantId: "m_2",
      totalAmount: "200.00",
      grossAmount: "200.00",
      feeAmount: "4.00",
      netAmount: "196.00",
      feeBps: 200,
      asset: "USDC",
      status: "failed",
      batchId: "batch_1",
      initiatedAt: "2026-12-20T10:02:30.000Z",
      completedAt: null,
      supersededById: null,
      superseded: false,
      chain: ["stl_fail"],
    },
  ],
  chains: [
    [
      {
        id: "stl_orig",
        merchantId: "m_1",
        totalAmount: "100.00",
        grossAmount: "100.00",
        feeAmount: "2.00",
        netAmount: "98.00",
        feeBps: 200,
        asset: "USDC",
        status: "failed",
        batchId: "batch_1",
        initiatedAt: "2026-12-20T10:01:00.000Z",
        completedAt: null,
        supersededById: "stl_retry1",
      },
      {
        id: "stl_retry1",
        merchantId: "m_1",
        totalAmount: "100.00",
        grossAmount: "100.00",
        feeAmount: "2.00",
        netAmount: "98.00",
        feeBps: 200,
        asset: "USDC",
        status: "completed",
        batchId: "batch_1",
        initiatedAt: "2026-12-20T10:02:00.000Z",
        completedAt: "2026-12-20T10:03:00.000Z",
        supersededById: null,
      },
    ],
    [
      {
        id: "stl_fail",
        merchantId: "m_2",
        totalAmount: "200.00",
        grossAmount: "200.00",
        feeAmount: "4.00",
        netAmount: "196.00",
        feeBps: 200,
        asset: "USDC",
        status: "failed",
        batchId: "batch_1",
        initiatedAt: "2026-12-20T10:02:30.000Z",
        completedAt: null,
        supersededById: null,
      },
    ],
  ],
};

describe("BatchDetailDialog", () => {
  jest.setTimeout(30000);
  const originalFetch = global.fetch;
  const originalWindowFetch = typeof window !== "undefined" ? window.fetch : undefined;

  afterEach(() => {
    global.fetch = originalFetch;
    if (typeof window !== "undefined" && originalWindowFetch) {
      window.fetch = originalWindowFetch;
    }
    jest.restoreAllMocks();
  });

  it("renders composition summary, failure callout, retry chain table, and StatusBadge rows", async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: mockBatchWithFailuresAndRetries }),
    } as Response);
    global.fetch = fetchMock;
    if (typeof window !== "undefined") {
      window.fetch = fetchMock;
    }

    renderDialog("batch_1");

    await waitFor(
      () => {
        expect(screen.getByTestId("composition-summary")).toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    const summary = screen.getByTestId("composition-summary");
    expect(within(summary).getByText("300.00 USDC")).toHaveClass("tabular-nums");
    expect(within(summary).getByText("6.00 USDC")).toHaveClass("tabular-nums");
    expect(within(summary).getByText("294.00 USDC")).toHaveClass("tabular-nums");
    expect(within(summary).getByText(/2 settlements · 3 attempts · 1 retried/)).toBeInTheDocument();

    const callout = screen.getByTestId("batch-failure-callout");
    expect(callout).toHaveAttribute("role", "alert");
    expect(within(callout).getByText("Batch has failed settlements")).toBeInTheDocument();
    expect(within(callout).getByText(/1 of 2 settlement chains ended in a failed state/i)).toBeInTheDocument();
    expect(within(callout).getByRole("link", { name: "stl_fail" })).toBeInTheDocument();

    const retrySection = screen.getByTestId("retry-chains");
    const retryTable = within(retrySection).getByRole("table");
    expect(within(retryTable).getByText("Latest net")).toBeInTheDocument();
    expect(within(retryTable).getByText("98.00 USDC")).toHaveClass("tabular-nums");
    expect(within(retryTable).getAllByText("Completed").length).toBeGreaterThan(0);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("overflow-y-auto");
  });

  it("omits failure callout and retry table when batch has no failures or retries", async () => {
    const cleanBatch: BatchDetail = {
      ...mockBatchWithFailuresAndRetries,
      status: "completed",
      counts: { pending: 0, processing: 0, completed: 1, failed: 0 },
      memberCount: 1,
      members: [
        {
          ...mockBatchWithFailuresAndRetries.members[1],
          id: "stl_ok",
          superseded: false,
          chain: ["stl_ok"],
        },
      ],
      chains: [
        [
          {
            ...mockBatchWithFailuresAndRetries.chains[0][1],
            id: "stl_ok",
          },
        ],
      ],
    };

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: cleanBatch }),
    } as Response);
    global.fetch = fetchMock;
    if (typeof window !== "undefined") {
      window.fetch = fetchMock;
    }

    renderDialog("batch_ok");

    await waitFor(
      () => {
        expect(screen.getByTestId("composition-summary")).toBeInTheDocument();
      },
      { timeout: 10000 },
    );

    expect(screen.queryByTestId("batch-failure-callout")).not.toBeInTheDocument();
    expect(screen.queryByTestId("retry-chains")).not.toBeInTheDocument();
  });
});
