import { render, screen } from "@testing-library/react";
import { KeyUsagePanel } from "../KeyUsagePanel";

const respond = (status: number, body: unknown = null, headers: Record<string, string> = {}) => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: status < 400,
    headers: new Headers(headers),
    json: async () => body,
  });
};

describe("KeyUsagePanel", () => {
  beforeEach(() => localStorage.clear());

  it("reports missing usage data instead of a zero allowance", async () => {
    respond(404);
    render(<KeyUsagePanel keyId="k1" />);
    expect(await screen.findByText("Usage information is unavailable")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("warns when usage approaches the limit", async () => {
    respond(200, { limit: 100, remaining: 10, resetAt: Math.floor(Date.now() / 1000) + 60 });
    render(<KeyUsagePanel keyId="k2" />);
    expect(await screen.findByText("Approaching limit")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Key usage" })).toHaveAttribute(
      "aria-valuenow",
      "90",
    );
  });

  it("flags an exhausted allowance", async () => {
    respond(200, { limit: 100, remaining: 0, resetAt: Math.floor(Date.now() / 1000) + 60 });
    render(<KeyUsagePanel keyId="k3" />);
    expect(await screen.findByText("Limit reached")).toBeInTheDocument();
  });
});
