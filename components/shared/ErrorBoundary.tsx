"use client";

import { Component, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, LifeBuoy, RotateCcw } from "lucide-react";
import { captureException } from "@/lib/errorReporting";
import { ROUTES } from "@/lib/navigation/routes";

const buttonBase =
  "inline-flex items-center justify-center rounded-lg px-4 h-11 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type Fallback = ReactNode | ((reset: () => void) => ReactNode);

interface ErrorBoundaryProps {
  children: ReactNode;
  pathname?: string;
  fallback?: Fallback;
  /** Label for the default retry button. */
  retryLabel?: string;
  /** Optional callback fired when the user resets the boundary. */
  onReset?: () => void;
  /** Optional support route override ("/contact" by default). */
  supportHref?: string;
  /**
   * Increment (or otherwise change) to remount the children with a clean
   * state after an error — the React-recommended way for a parent to offer a
   * programmatic "reset the boundary" action.
   */
  resetKey?: string | number;
}

interface ErrorBoundaryState {
  hasError: boolean;
  pathname?: string;
  resetKey?: string | number;
}

/**
 * Catches render errors thrown by descendant page components (e.g. a chart that
 * blows up) and shows a recoverable fallback card instead of a white screen.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    pathname: this.props.pathname,
    resetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    props: ErrorBoundaryProps,
    state: ErrorBoundaryState,
  ): ErrorBoundaryState | null {
    if (props.pathname !== state.pathname) {
      return { hasError: false, pathname: props.pathname, resetKey: props.resetKey };
    }
    if (props.resetKey !== state.resetKey) {
      // Parent-triggered reset: remount the children with a clean state.
      return { hasError: false, resetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: unknown, info: unknown) {
    console.error(
      "Unhandled render error caught by ErrorBoundary",
      error,
      info,
    );
    const componentStack = (info as { componentStack?: string } | null)
      ?.componentStack;
    captureException(error, { source: "boundary", componentStack });
  }

  handleReset = () => {
    this.props.onReset?.();
    // Reset the boundary so the children get a fresh render attempt.
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    if (this.props.fallback) {
      return typeof this.props.fallback === "function"
        ? this.props.fallback(this.handleReset)
        : this.props.fallback;
    }

    return (
      <div className="flex min-h-[50vh] items-center justify-center p-4 sm:p-6">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-card sm:p-8"
        >
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-status-down-border bg-status-down-bg">
            <AlertTriangle
              className="h-7 w-7 text-status-down"
              aria-hidden="true"
            />
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-status-down">
            Unexpected Error
          </p>
          <h2 className="mt-2 font-heading text-xl font-semibold tracking-tight text-foreground">
            Something went wrong
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This page ran into an unexpected error. You can try again, head
            back to your dashboard, or reach out to support.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={this.handleReset}
              className={`${buttonBase} gap-2 bg-primary font-semibold text-primary-foreground shadow-button hover:bg-primary-hover`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {this.props.retryLabel ?? "Try Again"}
            </button>
            <Link
              href={ROUTES.DASHBOARD}
              className={`${buttonBase} border border-border bg-background text-foreground hover:bg-muted`}
            >
              Go to Dashboard
            </Link>
          </div>
          <div className="mt-6 border-t border-border pt-4">
            <Link
              href={this.props.supportHref ?? "/contact"}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Contact Support</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }
}

export function ErrorBoundaryWithRouter({
  children,
  fallback,
}: {
  children: ReactNode;
  fallback?: Fallback;
}) {
  // `window.location.pathname` is not reactive: reading it here meant the
  // boundary kept showing the fallback after a client-side navigation,
  // because nothing re-rendered with a new `pathname` prop (#1133).
  const pathname = usePathname();
  return (
    <ErrorBoundary pathname={pathname} fallback={fallback}>
      {children}
    </ErrorBoundary>
  );
}
