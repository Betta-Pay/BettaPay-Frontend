"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Gauge, RefreshCcw } from "lucide-react";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/ui";
import { useRateLimitStore } from "@/lib/store/rateLimitStore";
import { UsageMeter, readNumericHeader } from "./UsageMeter";

interface RateLimitStatus {
  limit: number;
  remaining: number;
  resetAt: number;
}

function formatCountdown(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hours, minutes, secs].map((value) => value.toString().padStart(2, "0")).join(":");
}

export function RateLimitDisplay() {
  // Subscribe to the shared 429 window so updates from the API interceptor and
  // other tabs are reflected immediately in this display.
  const rateLimitedUntil = useRateLimitStore((state) => state.rateLimitedUntil);
  const secondsRemaining = useRateLimitStore((state) => state.secondsRemaining);
  const endpoint = useRateLimitStore((state) => state.endpoint);
  const storeLimit = useRateLimitStore((state) => state.limit);
  const tick = useRateLimitStore((state) => state.tick);

  const [status, setStatus] = useState<RateLimitStatus | null>(null);
  const [secondsUntilReset, setSecondsUntilReset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Tick the countdown using store's tick function when rate limited by 429
  useEffect(() => {
    if (rateLimitedUntil === 0) return;
    const timer = window.setInterval(() => {
      tick();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [rateLimitedUntil, tick]);

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/rate-limit/status", { cache: "no-store" });
      const limit = readNumericHeader(response.headers, "X-RateLimit-Limit");
      const remaining = readNumericHeader(response.headers, "X-RateLimit-Remaining");
      const resetAt = readNumericHeader(response.headers, "X-RateLimit-Reset");
      if (!response.ok || !Number.isFinite(limit) || !Number.isFinite(remaining) || !Number.isFinite(resetAt)) throw new Error();
      setStatus({ limit, remaining, resetAt });
      setSecondsUntilReset(Math.max(0, resetAt - Math.floor(Date.now() / 1000)));
    } catch {
      setError("Rate limit status is temporarily unavailable.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void loadStatus(); }, [loadStatus]);
  useEffect(() => {
    if (!status) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, status.resetAt - Math.floor(Date.now() / 1000));
      setSecondsUntilReset(remaining);
      if (remaining === 0) void loadStatus();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loadStatus, status]);

  const is429Active = secondsRemaining > 0;

  const policyLimit = storeLimit ?? status?.limit;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gauge className="size-4 text-primary" aria-hidden="true" /> API rate limit
        </CardTitle>
        <CardDescription>Current request allowance for this API client.</CardDescription>
        <CardAction>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => void loadStatus()}
            disabled={isLoading}
            aria-label="Refresh rate limit status"
          >
            <RefreshCcw
              className={isLoading ? "animate-spin motion-reduce:animate-none" : undefined}
              aria-hidden="true"
            />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        {is429Active && (
          <Alert variant="error" data-testid="rate-limit-429-banner">
            <AlertTriangle aria-hidden="true" />
            <AlertTitle>Rate Limit Exceeded (HTTP 429)</AlertTitle>
            <AlertDescription>
              <dl className="mt-2 grid gap-3 text-xs sm:grid-cols-3">
                <div>
                  <dt>Retry in</dt>
                  {/* Ticks every second, so keep it out of the live region. */}
                  <dd aria-live="off">
                    <span className="font-mono text-sm font-bold tabular-nums">
                      {formatCountdown(secondsRemaining)}
                    </span>{" "}
                    <span>({secondsRemaining}s remaining)</span>
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt>Endpoint</dt>
                  <dd className="break-all font-mono font-semibold">
                    {endpoint || "All Endpoints"}
                  </dd>
                </div>
                <div>
                  <dt>Policy</dt>
                  <dd className="font-semibold">
                    {policyLimit ? `${policyLimit} max requests / window` : "Policy unavailable"}
                  </dd>
                </div>
              </dl>
            </AlertDescription>
          </Alert>
        )}

        {error ? (
          <p role="alert" className="text-sm text-destructive">{error}</p>
        ) : status ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-3xl font-bold tabular-nums text-foreground">
                  {status.remaining.toLocaleString()}
                </p>
                <p className="text-xs text-muted-foreground">
                  requests remaining of {status.limit.toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                  {formatCountdown(secondsUntilReset)}
                </p>
                <p className="text-xs text-muted-foreground">until reset</p>
              </div>
            </div>
            <UsageMeter
              limit={status.limit}
              remaining={status.remaining}
              label="API rate limit usage"
              warningText="Approaching rate limit"
              size="lg"
            />
          </>
        ) : (
          <div role="status" aria-label="Loading rate limit status" className="space-y-3">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-3 w-full" />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
