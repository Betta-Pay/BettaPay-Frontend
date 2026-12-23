"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCcw } from "lucide-react";
import { Button, Skeleton } from "@/components/ui";
import { formatDistanceToNowStrict } from "date-fns";
import { UsageMeter, readNumericHeader } from "./UsageMeter";

interface KeyUsageStatus {
  limit: number;
  remaining: number;
  resetAt: number; // epoch seconds
  unit?: string; // e.g. "req/min"
}

function loadFromStorage(keyId: string) {
  try {
    const raw = localStorage.getItem(`bettapay.keyUsage.${keyId}`);
    if (!raw)
      return [] as Array<{ ts: number; used: number; remaining: number }>;
    return JSON.parse(raw) as Array<{
      ts: number;
      used: number;
      remaining: number;
    }>;
  } catch {
    return [] as Array<{ ts: number; used: number; remaining: number }>;
  }
}

function saveToStorage(
  keyId: string,
  arr: Array<{ ts: number; used: number; remaining: number }>,
) {
  try {
    localStorage.setItem(`bettapay.keyUsage.${keyId}`, JSON.stringify(arr));
  } catch {
    // ignore
  }
}

export function KeyUsagePanel({ keyId }: { keyId: string }) {
  const [status, setStatus] = useState<KeyUsageStatus | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<
    Array<{ ts: number; used: number; remaining: number }>
  >(() => {
    if (typeof window === "undefined") return [];
    return loadFromStorage(keyId).filter(
      (p) => Date.now() - p.ts <= 24 * 60 * 60 * 1000,
    );
  });

  const loadStatus = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/keys/${keyId}/usage`, {
        cache: "no-store",
      });
      if (!res.ok) {
        // try headers fallback
        const limit = readNumericHeader(res.headers, "X-RateLimit-Limit");
        const remaining = readNumericHeader(res.headers, "X-RateLimit-Remaining");
        const resetAt = readNumericHeader(res.headers, "X-RateLimit-Reset");
        const unit = res.headers.get("X-RateLimit-Unit") || undefined;
        if (
          Number.isFinite(limit) &&
          Number.isFinite(remaining) &&
          Number.isFinite(resetAt)
        ) {
          setStatus({ limit, remaining, resetAt, unit });
        } else {
          throw new Error("Unavailable");
        }
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const json = (await res.json().catch(() => null)) as any;
        if (
          json &&
          (typeof json.limit === "number" || typeof json.remaining === "number")
        ) {
          const limit = Number(
            json.limit ?? readNumericHeader(res.headers, "X-RateLimit-Limit"),
          );
          const remaining = Number(
            json.remaining ?? readNumericHeader(res.headers, "X-RateLimit-Remaining"),
          );
          const resetAt = Number(
            json.resetAt ?? json.reset ?? readNumericHeader(res.headers, "X-RateLimit-Reset"),
          );
          const unit =
            json.unit ?? res.headers.get("X-RateLimit-Unit") ?? undefined;
          if (
            !Number.isFinite(limit) ||
            !Number.isFinite(remaining) ||
            !Number.isFinite(resetAt)
          )
            throw new Error();
          setStatus({ limit, remaining, resetAt: Math.floor(resetAt), unit });
        } else {
          throw new Error("No usage data");
        }
      }
    } catch {
      setError("Usage information is unavailable");
    } finally {
      setIsLoading(false);
    }
  }, [keyId]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  // Persist a snapshot into local storage for simple client-side history
  useEffect(() => {
    if (!status) return;
    const point = {
      ts: Date.now(),
      used: Math.max(0, status.limit - status.remaining),
      remaining: status.remaining,
    };
    const next = [
      ...history.filter((p) => Date.now() - p.ts <= 24 * 60 * 60 * 1000),
      point,
    ];
    setHistory(next);
    saveToStorage(keyId, next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // small sparkline path generator
  const sparklinePath = useMemo(() => {
    if (!history.length) return null;
    const w = 120,
      h = 28,
      pad = 2;
    const maxUsed = Math.max(...history.map((p) => p.used), 1);
    return history
      .map((p, i) => {
        const x = Math.round(
          (i / Math.max(1, history.length - 1)) * (w - pad * 2) + pad,
        );
        const y = Math.round(h - ((p.used / maxUsed) * (h - pad * 2) + pad));
        return `${x},${y}`;
      })
      .join(" ");
  }, [history]);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Usage this window{status?.unit ? ` (${status.unit})` : ""}
        </p>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => void loadStatus()}
          disabled={isLoading}
          aria-label="Refresh key usage"
        >
          <RefreshCcw
            className={isLoading ? "animate-spin motion-reduce:animate-none" : undefined}
            aria-hidden="true"
          />
        </Button>
      </div>

      {error ? (
        <p role="status" className="text-xs text-muted-foreground">{error}</p>
      ) : status ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              <span className="text-lg font-semibold tabular-nums text-foreground">
                {status.remaining.toLocaleString()}
              </span>{" "}
              of {status.limit.toLocaleString()} left
            </p>
            {history.length > 1 && sparklinePath && (
              <svg
                className="h-7 w-24 text-muted-foreground"
                viewBox="0 0 120 28"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  points={sparklinePath}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
          <UsageMeter
            limit={status.limit}
            remaining={status.remaining}
            label="Key usage"
            warningText="Approaching limit"
          />
          {status.resetAt > 0 && (
            <p className="text-xs text-muted-foreground">
              Resets{" "}
              {formatDistanceToNowStrict(new Date(status.resetAt * 1000), { addSuffix: true })}
            </p>
          )}
        </>
      ) : (
        <div role="status" aria-label="Loading key usage" className="space-y-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-2 w-full" />
        </div>
      )}
    </div>
  );
}
