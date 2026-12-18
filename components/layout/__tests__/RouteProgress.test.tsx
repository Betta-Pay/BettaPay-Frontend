import { act, render } from "@testing-library/react";
import { usePathname } from "next/navigation";
import RouteProgress from "@/components/layout/RouteProgress";

// Issue #736 — the root route transition must not flash a full-screen
// spinner. These tests cover the replacement: a top progress bar that runs
// on navigation and disappears when done.

jest.mock("next/navigation", () => ({
  usePathname: jest.fn(),
}));

// RouteProgress portals into document.body; render() already attaches there.
const mockPathname = usePathname as jest.Mock;

describe("RouteProgress", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPathname.mockReturnValue("/overview");
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  it("renders nothing on first mount (idle)", () => {
    const { container } = render(<RouteProgress />);
    expect(container.querySelector('[data-testid="route-progress"]')).toBeNull();
    expect(document.body.querySelector('[data-testid="route-progress"]')).toBeNull();
  });

  it("starts the bar when the route changes and finishes it", () => {
    const { rerender } = render(<RouteProgress />);
    expect(document.body.querySelector('[data-testid="route-progress"]')).toBeNull();

    // Navigate: the bar appears at the top of the viewport.
    mockPathname.mockReturnValue("/payments");
    rerender(<RouteProgress />);
    const bar = document.body.querySelector('[data-testid="route-progress"]');
    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute("aria-hidden", "true");
    expect(bar?.getAttribute("data-phase")).toBe("started");

    // Fast ramp then inching: the bar keeps moving forward on slow loads. Timer
    // callbacks run outside React's batching, so advance inside act().
    act(() => jest.advanceTimersByTime(2500));
    expect(bar?.getAttribute("data-phase")).toBe("inching");
    const inner = bar?.firstElementChild as HTMLElement | null;
    expect(inner?.style.width).toBe("85%");
    expect(inner?.style.opacity).toBe("1");

    // And it completes at 100% before unmounting back to idle.
    act(() => jest.advanceTimersByTime(500));
    expect(bar?.getAttribute("data-phase")).toBe("done");
    expect(inner?.style.width).toBe("100%");
    expect(inner?.style.opacity).toBe("0");

    // After the fade window, the portal unmounts cleanly.
    act(() => jest.advanceTimersByTime(200));
    expect(document.body.querySelector('[data-testid="route-progress"]')).toBeNull();
  });

  it("restarts on back-to-back navigations without finishing first", () => {
    const { rerender } = render(<RouteProgress />);
    mockPathname.mockReturnValue("/payments");
    rerender(<RouteProgress />);
    act(() => jest.advanceTimersByTime(1000));

    mockPathname.mockReturnValue("/transactions");
    rerender(<RouteProgress />);
    const bar = document.body.querySelector('[data-testid="route-progress"]');
    expect(bar?.getAttribute("data-phase")).toBe("started");
  });

  it("progresses monotonically forward without regressing width", () => {
    const { rerender } = render(<RouteProgress />);
    mockPathname.mockReturnValue("/payments");
    rerender(<RouteProgress />);

    act(() => jest.advanceTimersByTime(50));
    const startedWidth = parseFloat(
      (document.body.querySelector('[data-testid="route-progress"]')?.firstElementChild as HTMLElement).style.width
    );

    act(() => jest.advanceTimersByTime(250));
    const inchingBar = document.body.querySelector('[data-testid="route-progress"]');
    expect(inchingBar?.getAttribute("data-phase")).toBe("inching");
    const inchingWidth = parseFloat((inchingBar?.firstElementChild as HTMLElement).style.width);
    expect(inchingWidth).toBeGreaterThanOrEqual(startedWidth);

    act(() => jest.advanceTimersByTime(2400));
    const doneBar = document.body.querySelector('[data-testid="route-progress"]');
    expect(doneBar?.getAttribute("data-phase")).toBe("done");
    const doneWidth = parseFloat((doneBar?.firstElementChild as HTMLElement).style.width);
    expect(doneWidth).toBe(100);
    expect(doneWidth).toBeGreaterThan(inchingWidth);
  });
});
