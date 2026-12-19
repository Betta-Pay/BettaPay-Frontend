"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Check,
  X,
  Loader2,
  ExternalLink,
  ArrowLeft,
  RefreshCw,
  Clock,
  Copy,
} from 'lucide-react';
import { CurrencyDisplay } from '@/components/shared';
import { truncateAddress } from '@/lib/utils/format';
import { getStellarExplorerTxUrl } from '@/lib/utils/explorer';
import { normalizePaymentStatus, PAYMENT_STATUS } from '@/lib/utils/constants';
import { apiClient } from '@/lib/api/axios';

type Status = 'processing' | 'success' | 'failed' | 'timeout';

/**
 * Fields of the payment status payload this page actually relies on.
 *
 * `GET /api/payments/:id` is documented with `amountUsdc` in the frontend
 * contract while the gateway returns the raw payment row, which names the
 * field `amount`; both are read. There is deliberately no merchant display
 * name here: the status payload only carries `merchantId`, and the only
 * endpoint exposing `Merchant.name` is authenticated and owner-scoped, so a
 * payer-facing page must not render a name it cannot verify.
 */
interface PaymentStatusPayload {
  status?: unknown;
  amount?: unknown;
  amountUsdc?: unknown;
  asset?: unknown;
  txHash?: unknown;
}

// ─── Polling config ───────────────────────────────────────────────────────────
// Base interval: 3 s. Backoff multiplier: 1.5×. Cap: 30 s.
// 60 attempts ≈ 3 minutes of total wall-clock time before giving up.
const POLL_BASE_MS = 3_000;
const POLL_BACKOFF = 1.5;
const POLL_CAP_MS = 30_000;
const POLL_MAX_ATTEMPTS = 60;

function nextDelay(attempt: number): number {
  const raw = POLL_BASE_MS * Math.pow(POLL_BACKOFF, attempt);
  return Math.min(raw, POLL_CAP_MS);
}

/**
 * The API answers with a `{ data: payment }` envelope, but older callers and
 * tests use a flat payment object. Support both rather than guessing.
 */
function unwrapPaymentPayload(body: unknown): PaymentStatusPayload | null {
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  const candidate =
    record.data && typeof record.data === 'object'
      ? (record.data as Record<string, unknown>)
      : record;
  return candidate as PaymentStatusPayload;
}

/**
 * Map the backend's payment vocabulary (initiated | completed | failed |
 * cancelled, plus legacy `success`) onto this page's terminal states. Every
 * other value keeps the page polling, as before.
 */
function resolveTerminalStatus(raw: unknown): 'success' | 'failed' | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  const lower = raw.toLowerCase().trim();
  // The backend's terminal failure statuses; `cancelled` is not part of the
  // canonical frontend vocabulary, so map it here.
  if (lower === 'cancelled' || lower === 'canceled') return 'failed';
  const normalized = normalizePaymentStatus(lower);
  if (normalized === PAYMENT_STATUS.COMPLETED) return 'success';
  if (normalized === PAYMENT_STATUS.FAILED) return 'failed';
  return null;
}

/** Numeric amount from whichever documented field carries it, else null. */
function readAmount(payment: PaymentStatusPayload): number | null {
  const raw = payment.amount ?? payment.amountUsdc;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (typeof raw === 'string' && raw.trim() !== '') {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

/** A hash is only usable when the payload actually carries a non-empty one. */
function readTxHash(payment: PaymentStatusPayload): string | null {
  if (typeof payment.txHash !== 'string') return null;
  const hash = payment.txHash.trim();
  return hash === '' ? null : hash;
}

export default function PaymentStatusPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const txId = (params?.txId as string) ?? '';
  const initialStatus = (searchParams?.get('status') as Status) || 'processing';

  const [status, setStatus] = useState<Status>(initialStatus);
  const [paymentData, setPaymentData] = useState<PaymentStatusPayload | null>(null);
  const [pollAttempt, setPollAttempt] = useState(0);
  const [copiedField, setCopiedField] = useState<'txId' | 'txHash' | null>(null);

  // Refs so the polling closure always sees the latest values without
  // needing to be re-created (avoids re-registering the effect).
  const attemptRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);
  // Incremented on every (re)start and on unmount. An in-flight request or a
  // queued timer from an older run can never schedule work for the current one.
  const runIdRef = useRef(0);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const isCurrentRun = useCallback(
    (runId: number) => mountedRef.current && runId === runIdRef.current,
    [],
  );

  const checkStatus = useCallback(
    async (runId: number) => {
      if (!isCurrentRun(runId)) return;

      try {
        const response = await apiClient.get(`/api/payments/${txId}`);

        // A restart or unmount may have happened while the request was in
        // flight; discard the result instead of scheduling another loop.
        if (!isCurrentRun(runId)) return;

        const payment = unwrapPaymentPayload(response?.data);

        if (payment) {
          setPaymentData(payment);

          const terminal = resolveTerminalStatus(payment.status);
          if (terminal) {
            clearTimer();
            setStatus(terminal);
            return; // terminal — stop polling
          }
        }
      } catch (err) {
        // A restart or unmount may have happened while the request was in
        // flight; discard the failure without logging it.
        if (!isCurrentRun(runId)) return;

        // Network / 5xx error — do NOT silently swallow and reschedule forever.
        // The attempt counter still advances so backoff and the retry cap apply.
        console.error('Failed to fetch payment status', err);
      }

      if (!isCurrentRun(runId)) return;

      attemptRef.current += 1;
      setPollAttempt(attemptRef.current);

      if (attemptRef.current >= POLL_MAX_ATTEMPTS) {
        clearTimer();
        setStatus('timeout');
        return;
      }

      const delay = nextDelay(attemptRef.current);
      clearTimer();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void checkStatus(runId);
      }, delay);
    },
    [txId, clearTimer, isCurrentRun],
  );

  /**
   * Single entry point for starting the poll loop: cancels whatever is
   * pending, invalidates older runs, and tracks the zero-delay kickoff so a
   * restart cannot stack a second loop on top of the first.
   */
  const startPolling = useCallback(() => {
    runIdRef.current += 1;
    const runId = runIdRef.current;

    clearTimer();
    attemptRef.current = 0;
    setPollAttempt(0);

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void checkStatus(runId);
    }, 0);
  }, [checkStatus, clearTimer]);

  useEffect(() => {
    mountedRef.current = true;

    if (status === 'processing') {
      startPolling();
    }

    return () => {
      mountedRef.current = false;
      runIdRef.current += 1;
      clearTimer();
    };
    // startPolling is stable (useCallback over checkStatus, which is keyed on
    // [txId]); status intentionally omitted — we only want to (re-)start the
    // loop when the parent renders this effect for the first time or when txId
    // changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [txId]);

  // Allow the "Try Again" and manual-refresh buttons to restart polling cleanly.
  const restartPolling = useCallback(() => {
    if (!mountedRef.current) return;
    // Drop the previous attempt's amount/hash so a stale value cannot flash
    // while the new poll is in flight.
    setPaymentData(null);
    setStatus('processing');
    startPolling();
  }, [startPolling]);

  const handleCopy = useCallback((value: string, field: 'txId' | 'txHash') => {
    if (!value) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(value).then(() => {
        setCopiedField(field);
        setTimeout(() => setCopiedField(null), 2000);
      });
    }
  }, []);

  const amount = paymentData ? readAmount(paymentData) : null;
  const currency =
    paymentData && typeof paymentData.asset === 'string' && paymentData.asset.trim() !== ''
      ? paymentData.asset
      : undefined;
  const txHash = paymentData ? readTxHash(paymentData) : null;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md">
        <AnimatePresence mode="wait">
          {status === 'processing' && (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                <div className="h-1.5 w-full bg-status-progress" aria-hidden="true" />
                <CardContent className="px-6 py-8 flex flex-col items-center text-center space-y-5">
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full border-4 border-status-progress-border border-t-status-progress animate-spin motion-reduce:animate-none"
                    />
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-status-progress-border bg-status-progress-bg text-status-progress shadow-xs">
                      <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Badge variant="progress">Confirming on Stellar</Badge>
                    <h2 className="font-heading text-2xl font-bold text-foreground">
                      Confirming Payment
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Waiting for Stellar network confirmation...
                    </p>
                  </div>

                  <div
                    role="status"
                    aria-live="polite"
                    className="w-full rounded-xl border border-status-progress-border bg-status-progress-bg px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-status-progress"
                  >
                    <span className="inline-flex items-center gap-2 font-medium">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-status-progress animate-pulse motion-reduce:animate-none"
                      />
                      <span>Checking network finality</span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {pollAttempt > 0
                        ? `Poll ${pollAttempt}/${POLL_MAX_ATTEMPTS}`
                        : 'Connecting...'}
                    </span>
                  </div>

                  <div className="w-full rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Transaction ID</span>
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {truncateAddress(txId)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Status</span>
                      <span className="font-medium text-status-progress">
                        Awaiting consensus
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {status === 'timeout' && (
            <motion.div
              key="timeout"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                <div className="h-1.5 w-full bg-status-warn" aria-hidden="true" />
                <CardContent className="px-6 py-8 flex flex-col items-center text-center space-y-5">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-status-warn-border bg-status-warn-bg text-status-warn">
                    <Clock className="h-9 w-9" aria-hidden="true" />
                  </div>

                  <div className="space-y-2">
                    <Badge variant="warning">Confirmation Delayed</Badge>
                    <h2 className="font-heading text-2xl font-bold text-foreground">
                      Still Confirming
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      The network is taking longer than expected. Your payment
                      may still go through — check back in a few minutes.
                    </p>
                  </div>

                  <div className="w-full rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Transaction ID</span>
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {truncateAddress(txId)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Polling</span>
                      <span className="font-medium text-status-warn">
                        Paused after {POLL_MAX_ATTEMPTS} checks
                      </span>
                    </div>
                  </div>

                  <div className="w-full flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => router.back()}
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" /> Back
                    </Button>
                    <Button className="flex-1" onClick={restartPolling}>
                      <RefreshCw className="w-4 h-4 mr-2" aria-hidden="true" /> Check Again
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {status === 'success' && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                <div className="h-1.5 w-full bg-status-ok" aria-hidden="true" />
                <CardContent className="px-6 py-8 flex flex-col items-center text-center space-y-5">
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-status-ok-border bg-status-ok-bg text-status-ok"
                  >
                    <Check className="h-10 w-10" aria-hidden="true" />
                  </motion.div>

                  <div className="space-y-2">
                    <Badge variant="success">Settled</Badge>
                    <h2 className="font-heading text-2xl font-bold text-foreground">
                      Payment Successful
                    </h2>
                  </div>

                  <div className="font-heading text-4xl font-bold tracking-tight text-foreground tabular-nums">
                    <CurrencyDisplay
                      amount={amount}
                      currency={currency}
                      className="font-heading text-4xl font-bold text-foreground tabular-nums"
                    />
                  </div>

                  <div className="w-full rounded-xl border border-border bg-muted/40 p-4 space-y-3 text-sm text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Transaction ID</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono font-semibold tabular-nums text-foreground">
                          {truncateAddress(txId)}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleCopy(txId, 'txId')}
                          className="h-6 w-6 text-muted-foreground hover:text-foreground"
                          aria-label="Copy Transaction ID"
                        >
                          {copiedField === 'txId' ? (
                            <Check className="h-3 w-3 text-status-ok" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </div>
                    {txHash && (
                      <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                        <span className="text-muted-foreground">Network Hash</span>
                        <div className="flex items-center gap-1">
                          <a
                            href={getStellarExplorerTxUrl(txHash)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-status-info-border bg-status-info-bg px-2 py-0.5 font-mono text-xs font-semibold text-status-info transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            title={txHash}
                          >
                            <span>{truncateAddress(txHash)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                          </a>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleCopy(txHash, 'txHash')}
                            className="h-6 w-6 text-muted-foreground hover:text-foreground"
                            aria-label="Copy Network Hash"
                          >
                            {copiedField === 'txHash' ? (
                              <Check className="h-3 w-3 text-status-ok" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3 w-3" aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <Button
                    className="w-full h-11 rounded-xl font-semibold"
                    onClick={() => router.push('/')}
                  >
                    Return to Merchant
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {status === 'failed' && (
            <motion.div
              key="failed"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="w-full"
            >
              <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
                <div className="h-1.5 w-full bg-status-down" aria-hidden="true" />
                <CardContent className="px-6 py-8 flex flex-col items-center text-center space-y-5">
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-status-down-border bg-status-down-bg text-status-down"
                  >
                    <X className="h-10 w-10" aria-hidden="true" />
                  </motion.div>

                  <div className="space-y-2">
                    <Badge variant="destructive">Transaction Failed</Badge>
                    <h2 className="font-heading text-2xl font-bold text-foreground">
                      Payment Failed
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      The transaction was rejected by the network.
                    </p>
                  </div>

                  <div className="w-full rounded-xl border border-border bg-muted/40 p-4 space-y-2.5 text-sm text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">Transaction ID</span>
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        {truncateAddress(txId)}
                      </span>
                    </div>
                  </div>

                  <div className="w-full flex gap-3">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => router.back()}
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" aria-hidden="true" /> Back
                    </Button>
                    <Button className="flex-1" onClick={restartPolling}>
                      Try Again
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
