"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Home, LifeBuoy, RotateCcw } from "lucide-react";
import { captureException } from "@/lib/errorReporting";
import { ROUTES } from "@/lib/navigation/routes";

interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

const primaryActionClass =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-button transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto";

const secondaryActionClass =
  "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:w-auto";

export default function ErrorPage({ error, reset }: RouteErrorProps) {
  useEffect(() => {
    console.error("Unhandled route error", error);
    captureException(error, { source: "boundary" });
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border px-6 py-4">
        <Link href={ROUTES.HOME} className="inline-flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 p-1">
            <Image
              src="/logo.png"
              alt="BettaPay Logo"
              width={24}
              height={24}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-semibold text-foreground">BettaPay</span>
        </Link>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 items-center justify-center px-4 py-12"
      >
        <div
          role="alert"
          className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 text-center shadow-card sm:p-8"
        >
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-status-down-border bg-status-down-bg">
            <AlertTriangle
              aria-hidden="true"
              className="h-8 w-8 text-status-down"
            />
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-status-down">
            Application Error
          </p>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Something went wrong
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
            An unexpected error interrupted this page. Your account and funds
            remain safe — you can retry loading this screen or return home.
          </p>

          {error.digest && (
            <p className="mt-4 inline-flex items-center rounded-md border border-border bg-muted/60 px-2.5 py-1 font-mono text-xs text-muted-foreground">
              Reference: {error.digest}
            </p>
          )}

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button type="button" onClick={reset} className={primaryActionClass}>
              <RotateCcw aria-hidden="true" className="h-4 w-4" />
              Try Again
            </button>
            <Link href={ROUTES.HOME} className={secondaryActionClass}>
              <Home aria-hidden="true" className="h-4 w-4" />
              Return to Home
            </Link>
          </div>

          <div className="mt-6 border-t border-border pt-4">
            <Link
              href="/contact"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LifeBuoy aria-hidden="true" className="h-3.5 w-3.5" />
              <span>Contact Support</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        <div className="mb-2 flex items-center justify-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded-lg bg-primary/10 p-0.5">
            <Image
              src="/logo.png"
              alt="BettaPay Logo"
              width={16}
              height={16}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-semibold text-foreground">BettaPay</span>
        </div>
        <p>
          &copy; 2026 BettaPay Inc. Built on Stellar &middot; Non-custodial
          payments
        </p>
      </footer>
    </div>
  );
}
