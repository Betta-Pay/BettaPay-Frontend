"use client";

import "./globals.css";
import { useEffect } from "react";
import { AlertTriangle, Home, LifeBuoy, RotateCcw } from "lucide-react";
import { captureException } from "@/lib/errorReporting";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("Unhandled global error", error);
    captureException(error, { source: "boundary" });
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <div className="flex min-h-screen flex-col">
          <header className="border-b border-border px-6 py-4">
            <a href="/" className="inline-flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="BettaPay Logo"
                  width={24}
                  height={24}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="font-semibold text-foreground">BettaPay</span>
            </a>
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
                Critical Error
              </p>
              <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Something went wrong
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
                BettaPay encountered a critical application error. Your funds
                and account remain safe — try reloading the app or contact our
                support team.
              </p>

              {error.digest && (
                <p className="mt-4 inline-flex items-center rounded-md border border-border bg-muted/60 px-2.5 py-1 font-mono text-xs text-muted-foreground">
                  {`Reference: ${error.digest}`}
                </p>
              )}

              <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-button transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
                >
                  <RotateCcw aria-hidden="true" className="h-4 w-4" />
                  Try Again
                </button>
                <a
                  href="/"
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
                >
                  <Home aria-hidden="true" className="h-4 w-4" />
                  Return to Home
                </a>
              </div>

              <div className="mt-6 border-t border-border pt-4">
                <a
                  href="/contact"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <LifeBuoy aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Contact Support</span>
                </a>
              </div>
            </div>
          </main>

          <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
            <p>
              &copy; 2026 BettaPay Inc. Built on Stellar &middot; Non-custodial
              payments
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
