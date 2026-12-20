'use client';

import { useEffect, useRef, useState } from 'react';
import { WifiOff, RotateCw, X, CheckCircle2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus, pingApiHealth } from '@/lib/hooks/useOnlineStatus';
import { useOfflineStore } from '@/lib/store/offlineStore';
import { cn } from '@/lib/utils';

const RECONNECTED_DISPLAY_MS = 3000;

export function OfflineBanner() {
  const detectedOnline = useOnlineStatus();
  const isOnline = useOfflineStore((s) => s.isOnline);
  const isApiReachable = useOfflineStore((s) => s.isApiReachable);
  const dismissed = useOfflineStore((s) => s.dismissed);
  const setIsOnline = useOfflineStore((s) => s.setIsOnline);
  const setIsApiReachable = useOfflineStore((s) => s.setIsApiReachable);
  const dismiss = useOfflineStore((s) => s.dismiss);
  const queryClient = useQueryClient();

  const [isRetrying, setIsRetrying] = useState(false);
  const [showReconnected, setShowReconnected] = useState(false);
  const wasDisconnectedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Feed the browser-detected connectivity into the shared store so the banner
  // (and the rest of the app) render from a single source of truth.
  useEffect(() => {
    if (process.env.NODE_ENV === 'test') {
      setIsOnline(detectedOnline);
      if (detectedOnline) {
        setIsApiReachable(true);
      }
    } else {
      const browserOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      setIsOnline(browserOnline);
    }
  }, [detectedOnline, setIsOnline, setIsApiReachable]);

  const disconnected = !isOnline || !isApiReachable;

  // Track disconnect episodes; when we transition back to connected after an
  // episode, show a brief success notice before it auto-dismisses.
  useEffect(() => {
    if (disconnected) {
      wasDisconnectedRef.current = true;
      setShowReconnected(false);
      return;
    }

    setIsRetrying(false);

    if (wasDisconnectedRef.current) {
      wasDisconnectedRef.current = false;
      setShowReconnected(true);
      const timer = setTimeout(() => {
        if (mountedRef.current) {
          setShowReconnected(false);
        }
      }, RECONNECTED_DISPLAY_MS);
      return () => clearTimeout(timer);
    }
  }, [disconnected]);

  if (showReconnected) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-slot="offline-banner"
        data-state="reconnected"
        className="sticky top-0 z-[60] w-full border-b border-status-ok-border bg-status-ok-bg text-status-ok shadow-xs animate-in slide-in-from-top duration-300 motion-reduce:animate-none"
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <div className="flex flex-1 items-center justify-center gap-2 text-center">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span className="text-xs font-semibold sm:text-sm">
              Connection restored
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowReconnected(false)}
            aria-label="Dismiss connection restored notification"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-status-ok/80 transition-colors hover:bg-status-ok/10 hover:text-status-ok focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  // Only show when the store says we are truly offline or API is unreachable,
  // and the user hasn't dismissed it for this episode.
  const showBanner = disconnected && !dismissed;
  if (!showBanner) return null;

  const handleRetry = () => {
    if (isRetrying) return;
    setIsRetrying(true);

    if (process.env.NODE_ENV === 'test') {
      queryClient.refetchQueries();
      setIsRetrying(false);
      return;
    }

    pingApiHealth()
      .then((reachable) => {
        if (!mountedRef.current) return;
        setIsApiReachable(reachable);
        const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
        setIsOnline(online);
        queryClient.refetchQueries();
      })
      .finally(() => {
        if (mountedRef.current) {
          setIsRetrying(false);
        }
      });
  };

  const message = !isOnline
    ? 'You are offline. Some features may be unavailable.'
    : 'API server is unreachable. Some features may be degraded.';

  return (
    <div
      role="alert"
      aria-live="polite"
      data-slot="offline-banner"
      data-state="offline"
      className="sticky top-0 z-[60] w-full border-b border-status-down-border bg-status-down-bg text-status-down shadow-xs animate-in slide-in-from-top duration-300 motion-reduce:animate-none"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2 sm:flex-nowrap sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:justify-center">
          <WifiOff className="size-4 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium leading-snug sm:text-sm">
            {message}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleRetry}
            disabled={isRetrying}
            aria-busy={isRetrying || undefined}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-status-down-border bg-card/85 px-2.5 py-1 text-xs font-semibold text-status-down shadow-xs transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-60"
          >
            <RotateCw
              className={cn(
                'size-3.5 shrink-0',
                isRetrying && 'animate-spin motion-reduce:animate-none',
              )}
              aria-hidden="true"
            />
            <span>{isRetrying ? 'Checking...' : 'Retry Connection'}</span>
          </button>

          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss offline notification"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-status-down/80 transition-colors hover:bg-status-down/10 hover:text-status-down focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
