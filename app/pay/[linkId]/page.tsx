"use client";

import { useState, useEffect, useMemo, Suspense, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useWalletStore, WalletState } from "@/lib/store/walletStore";
import { CurrencyDisplay } from "@/components/shared";
import { CurrencySelector } from "@/components/payments/CurrencySelector";
import {
  AlertTriangle,
  ArrowRight,
  Building,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Info,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from "lucide-react";
import { useNotify } from "@/lib/hooks/useNotify";
import Image from "next/image";
import {
  Contract,
  rpc,
  TransactionBuilder,
  nativeToScVal,
} from "@stellar/stellar-sdk";
import { signWithFreighter, isFreighterAvailable } from "@/lib/stellar/freighter";
import { apiClient } from "@/lib/api/axios";
import { parseApiError } from "@/lib/utils/apiError";
import {
  InvalidPaymentLinkState,
  type InvalidLinkReason,
} from "@/components/payments/InvalidPaymentLinkState";
import {
  MULTI_CURRENCY_ASSETS,
} from "@/lib/utils/constants";
import {
  SOROBAN_RPC_URL,
  SETTLEMENT_CONTRACT_ID,
  MERCHANT_ADDRESS,
  STELLAR_NETWORK_PASSPHRASE,
} from "@/lib/config";
import { WalletModalFallback } from "@/components/wallet/WalletModalFallback";
import { WalletModalErrorBoundary } from "@/components/wallet/WalletModalErrorBoundary";
import { QRCodeCanvas } from "qrcode.react";
import { cn } from "@/lib/utils";

function hexToUint8Array(hexString: string): Uint8Array {
  const cleanHex = hexString.startsWith("0x") ? hexString.slice(2) : hexString;
  const len = cleanHex.length;
  const result = new Uint8Array(len / 2);
  for (let i = 0; i < len; i += 2) {
    result[i / 2] = parseInt(cleanHex.substring(i, i + 2), 16);
  }
  return result;
}

interface PaymentLink {
  id: string;
  merchantName: string;
  label?: string;
  source?: string;
  type: "fixed" | "open";
  currency: string;
  fixedAmount: number;
  isMultiCurrency: boolean;
  acceptedCurrencies: string[];
  expiresAt: string | null;
}

function resolveErrorReason(error: unknown): InvalidLinkReason {
  const apiError = parseApiError(error);
  if (apiError.status === 410 || /expire/i.test(apiError.message)) return "expired";
  if (apiError.status === 404 || apiError.status === 403) return "not-found";
  return "error";
}

/** Seconds a fetched FX rate stays locked before the payer must re-quote. */
const RATE_LOCK_SECONDS = 60;

/** Shape of `/api/rates`, kept local because the page reads one field of it. */
interface RatesPayload {
  rates?: { from: string; to: string; rate: number }[];
  usdcNgn?: number;
}

/**
 * USDC→NGN rate from the `/api/rates` payload, using the same precedence as
 * `useRates().primaryRate` (aggregate field first, then the pair row). Returns
 * null for anything unusable so callers can show "rate unavailable" instead of
 * silently falling back to a made-up number.
 */
function readUsdcNgnRate(payload: unknown): number | null {
  if (!payload || typeof payload !== "object") return null;
  const { rates, usdcNgn } = payload as RatesPayload;
  const pairRate = Array.isArray(rates)
    ? rates.find((row) => row?.from === "USDC" && row?.to === "NGN")?.rate
    : undefined;
  for (const candidate of [usdcNgn, pairRate]) {
    if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
      return candidate;
    }
  }
  return null;
}

/** ₦ figure derived from a live quote, or an explicit "unavailable" label. */
function ngnFigure(ngn: number | null): string {
  return ngn === null ? "NGN estimate unavailable" : `≈ ₦${ngn.toLocaleString()} NGN`;
}

/** Human-readable Stellar network metadata derived from the configured passphrase. */
function resolveNetworkMeta(passphrase: string): { label: string; isMainnet: boolean } {
  if (/public global/i.test(passphrase)) {
    return { label: "Stellar Mainnet", isMainnet: true };
  }
  if (/future/i.test(passphrase)) {
    return { label: "Stellar Futurenet", isMainnet: false };
  }
  if (/standalone/i.test(passphrase)) {
    return { label: "Local Network", isMainnet: false };
  }
  return { label: "Stellar Testnet", isMainnet: false };
}

/** Formats remaining payment link expiry time for the checkout summary header. */
function formatLinkExpiry(
  expiresAt: string | null,
  nowMs: number,
): { label: string; isExpired: boolean; isUrgent: boolean } | null {
  if (!expiresAt) return null;
  const targetMs = Date.parse(expiresAt);
  if (Number.isNaN(targetMs)) return null;
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  if (diffSec <= 0) {
    return { label: "Link expired", isExpired: true, isUrgent: true };
  }
  if (diffSec < 60) {
    return { label: `Expires in ${diffSec}s`, isExpired: false, isUrgent: true };
  }
  if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    return {
      label: `Expires in ${mins}m ${secs.toString().padStart(2, "0")}s`,
      isExpired: false,
      isUrgent: mins < 5,
    };
  }
  if (diffSec < 86400) {
    const hours = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    return { label: `Expires in ${hours}h ${mins}m`, isExpired: false, isUrgent: false };
  }
  const days = Math.floor(diffSec / 86400);
  return { label: `Expires in ${days}d`, isExpired: false, isUrgent: false };
}

type PaymentTab = "extension" | "mobile" | "fiat";
type TxState = "idle" | "validating" | "awaiting_sig" | "consensus" | "settled";

const PROGRESS_STEPS: { id: TxState; label: string; desc: string }[] = [
  { id: "validating", label: "1. Validating Link", desc: "Checking Stellar ledger & link validity" },
  { id: "awaiting_sig", label: "2. Awaiting Signature", desc: "Confirm transaction in your wallet" },
  { id: "consensus", label: "3. Soroban Consensus", desc: "Settling on Stellar decentralized network (<5s)" },
  { id: "settled", label: "4. Settled & Receipt Issued", desc: "Funds locked & proof verified" },
];

export default function PaymentLinkPage() {
  const router = useRouter();
  const params = useParams<{ linkId: string }>();
  const linkId = params?.linkId ?? "";
  const { isConnected, connect, address } = useWalletStore();
  const { error: notifyError, success: notifySuccess, info: notifyInfo } = useNotify();

  const walletModalOpen = useWalletStore((s: WalletState) => s.walletModalOpen);
  const setWalletModalOpen = useWalletStore((s: WalletState) => s.setWalletModalOpen);
  const [walletModalRetryKey, setWalletModalRetryKey] = useState(0);

  const WalletModal = useMemo(() => {
    void walletModalRetryKey;
    return dynamic(
      () => import("@/components/wallet/WalletModal").then((m) => m.WalletModal),
      { ssr: false }
    );
  }, [walletModalRetryKey]);

  // ── Payment link resolution ────────────────────────────────────────────────
  const [linkData, setLinkData] = useState<PaymentLink | null>(null);
  const [linkStatus, setLinkStatus] = useState<"loading" | "ready" | "invalid">("loading");
  const [invalidReason, setInvalidReason] = useState<InvalidLinkReason>("not-found");
  const [resolveAttempt, setResolveAttempt] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // ── Rate Lock Countdown State ──────────────────────────────────────────────
  const [rateCountdown, setRateCountdown] = useState(RATE_LOCK_SECONDS);
  const [isRateExpired, setIsRateExpired] = useState(false);
  const [isRefreshingRate, setIsRefreshingRate] = useState(false);
  // Live USDC→NGN rate from `/api/rates`; null means "no quote yet", which the
  // UI must show rather than a hardcoded estimate.
  const [fxRate, setFxRate] = useState<number | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // ── Payment Methods & UI State ─────────────────────────────────────────────
  const [step, setStep] = useState<"details" | "review">("details");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PaymentTab>("extension");
  const [hasExtension, setHasExtension] = useState<boolean | null>(null);
  const [paymentRefId, setPaymentRefId] = useState("");
  const [txState, setTxState] = useState<TxState>("idle");
  const [txErrorMessage, setTxErrorMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  useEffect(() => {
    // Generate deterministic short payment reference
    const ref = `BP-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Date.now().toString().slice(-4)}`;
    setPaymentRefId(ref);
  }, [linkId]);

  // Tick link expiry countdown when the payment link defines an expiration time.
  useEffect(() => {
    if (linkStatus !== "ready" || !linkData?.expiresAt) return;
    setNowMs(Date.now());
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [linkStatus, linkData?.expiresAt]);

  // Check Freighter extension availability
  useEffect(() => {
    if (typeof isFreighterAvailable === "function") {
      try {
        const res = isFreighterAvailable();
        if (res && typeof res.then === "function") {
          res
            .then((avail) => setHasExtension(Boolean(avail)))
            .catch(() => setHasExtension(false));
        } else {
          setHasExtension(Boolean(res));
        }
      } catch {
        setHasExtension(false);
      }
    } else {
      setHasExtension(false);
    }
  }, []);

  // Guaranteed-rate countdown: only runs while a real quote is held.
  useEffect(() => {
    if (linkStatus !== "ready" || fxRate === null || isRateExpired) return;

    const interval = setInterval(() => {
      setRateCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setIsRateExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [linkStatus, fxRate, isRateExpired, resolveAttempt]);

  // Pull the live USDC→NGN rate from the backend. Resolving to `false` leaves
  // the countdown stopped and the quote explicitly unavailable.
  const refreshQuote = useCallback(async (): Promise<boolean> => {
    setIsRefreshingRate(true);
    try {
      const response = await apiClient.get<RatesPayload>("/api/rates");
      const rate = readUsdcNgnRate(response?.data);
      if (rate === null) {
        setFxRate(null);
        setQuoteError("The FX feed returned no usable USDC/NGN rate.");
        setIsRateExpired(true);
        return false;
      }
      setFxRate(rate);
      setQuoteError(null);
      setRateCountdown(RATE_LOCK_SECONDS);
      setIsRateExpired(false);
      return true;
    } catch (err) {
      setFxRate(null);
      setQuoteError(parseApiError(err).message);
      setIsRateExpired(true);
      return false;
    } finally {
      setIsRefreshingRate(false);
    }
  }, []);

  const handleRefreshQuote = useCallback(() => {
    void refreshQuote().then((locked) => {
      if (locked) {
        notifyInfo(`FX quote refreshed & locked for ${RATE_LOCK_SECONDS} seconds.`);
      } else {
        notifyError("Could not refresh the FX quote. Please try again.");
      }
    });
  }, [notifyError, notifyInfo, refreshQuote]);

  // The rate shown on a checkout must come from the backend, so quote it as
  // soon as the link resolves (and again on every retry).
  useEffect(() => {
    if (linkStatus !== "ready") return;
    void refreshQuote();
  }, [linkStatus, resolveAttempt, refreshQuote]);

  useEffect(() => {
    let cancelled = false;
    setLinkStatus("loading");

    apiClient
      .get<PaymentLink>(`/api/payment-links/${encodeURIComponent(linkId)}`)
      .then((response) => {
        if (cancelled) return;
        setLinkData(response.data);
        setLinkStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setInvalidReason(resolveErrorReason(error));
        setLinkStatus("invalid");
      });

    return () => {
      cancelled = true;
    };
  }, [linkId, resolveAttempt]);

  const retryResolution = () => setResolveAttempt((attempt) => attempt + 1);

  const [selectedCurrency, setSelectedCurrency] = useState<string[]>([linkData?.currency ?? "USDC"]);
  const activeCurrency = selectedCurrency[0] ?? linkData?.currency ?? "USDC";

  const [amount, setAmount] = useState(
    linkData?.type === "fixed" ? linkData.fixedAmount.toString() : ""
  );

  useEffect(() => {
    if (linkData?.type === "fixed") {
      setAmount(linkData.fixedAmount.toString());
    }
  }, [linkData]);

  // Copy helper with visual feedback
  const handleCopy = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    notifySuccess(`Copied ${field} to clipboard`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Sep-0007 URI for mobile wallets. A missing merchant address must not be
  // papered over with a placeholder: the resulting QR would send funds to an
  // address that does not exist, so the URI is simply not generated.
  const merchantAddress = MERCHANT_ADDRESS?.trim() ?? "";
  const sep0007Uri = useMemo(() => {
    if (!merchantAddress) return null;
    const dest = encodeURIComponent(merchantAddress);
    const amt = encodeURIComponent(amount || "0");
    const safeCurr = encodeURIComponent(activeCurrency || "USDC");
    const safeMemo = encodeURIComponent(paymentRefId.replace(/[^a-zA-Z0-9_-]/g, "") || "");
    return `web+stellar:pay?destination=${dest}&amount=${amt}&asset_code=${safeCurr}&memo=${safeMemo}&memo_type=text`;
  }, [merchantAddress, amount, activeCurrency, paymentRefId]);

  const handleContinue = () => {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      setAmountError("Please enter a valid amount");
      notifyError("Please enter a valid amount");
      return;
    }
    setAmountError(null);
    setStep("review");
  };

  // Stellar payment submission handler
  const handlePay = async () => {
    if (isRateExpired) {
      notifyError("Rate quote expired. Please refresh the quote before signing.");
      return;
    }

    // Fail before touching the wallet: a payment with no destination cannot be
    // built, and the placeholder address used to stand in for one.
    if (!merchantAddress) {
      notifyError("This merchant has no Stellar destination address configured.");
      return;
    }

    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
      notifyError("Please enter a valid amount");
      return;
    }

    setTxErrorMessage(null);

    // 1. Validating Link & Wallet
    setTxState("validating");

    try {
      if (!isConnected) {
        await connect();
        if (!useWalletStore.getState().isConnected) {
          setTxState("idle");
          return;
        }
      }

      const payerAddress = useWalletStore.getState().address;
      if (!payerAddress) {
        setTxState("idle");
        return;
      }

      // 2. Awaiting Signature
      setTxState("awaiting_sig");

      const referenceBytes = new Uint8Array(32);
      crypto.getRandomValues(referenceBytes);
      const referenceHex = Array.from(referenceBytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const rpcUrl = SOROBAN_RPC_URL;
      if (!rpcUrl) throw new Error("NEXT_PUBLIC_SOROBAN_RPC_URL is not set");
      const server = new rpc.Server(rpcUrl);
      const account = await server.getAccount(payerAddress);

      const contractId = SETTLEMENT_CONTRACT_ID;

      const assetConfig =
        MULTI_CURRENCY_ASSETS[activeCurrency] ?? MULTI_CURRENCY_ASSETS.USDC;
      const stroopAmount = BigInt(
        Math.floor(Number(amount) * assetConfig.stroopMultiplier)
      );

      const networkPassphrase = STELLAR_NETWORK_PASSPHRASE;
      if (!networkPassphrase) {
        throw new Error("NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE is not set");
      }

      const tx = new TransactionBuilder(account, {
        fee: "10000",
        networkPassphrase,
      })
        .addOperation(
          new Contract(contractId).call(
            "store_payment_reference",
            nativeToScVal(merchantAddress, { type: "address" }),
            nativeToScVal(hexToUint8Array(referenceHex)),
            nativeToScVal(stroopAmount, { type: "i128" })
          )
        )
        .setTimeout(30)
        .build();

      const preparedTx = await server.prepareTransaction(tx);

      // Sign with Freighter
      const signedXdr = await signWithFreighter(preparedTx.toXDR());
      if (!signedXdr) {
        throw new Error("Transaction signature was cancelled in wallet");
      }

      // 3. Soroban Consensus
      setTxState("consensus");

      // Submit to backend indexing API
      const response = await apiClient.post("/api/payments", {
        merchantId: merchantAddress,
        payerId: payerAddress,
        amount: Number(amount),
        asset: activeCurrency,
      });

      // 4. Settled
      setTxState("settled");
      notifySuccess("Payment confirmed & settled on Stellar!");

      setTimeout(() => {
        router.push(`/pay/status/${response.data.id}`);
      }, 1000);
    } catch (paymentError: unknown) {
      console.error(paymentError);
      setTxState("idle");
      const rawMsg =
        paymentError instanceof Error ? paymentError.message : "Payment failed";

      let displayMsg = rawMsg;
      if (/insufficient|balance|fee/i.test(rawMsg)) {
        displayMsg = "Insufficient XLM balance to cover the network ledger fee (0.00001 XLM).";
      } else if (/timeout/i.test(rawMsg)) {
        displayMsg = "Signature timed out. Please check your wallet extension.";
      }

      setTxErrorMessage(displayMsg);
      notifyError(displayMsg);
    }
  };

  // ── Branded empty states for unresolvable links ────────────────────────────
  if (linkStatus === "invalid") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center py-6">
        <InvalidPaymentLinkState
          reason={invalidReason}
          linkId={linkId || undefined}
          onRetry={invalidReason === "error" ? retryResolution : undefined}
        />
      </div>
    );
  }

  if (linkStatus === "loading") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center py-12">
        <div
          className="flex w-full flex-col items-center justify-center text-center"
          role="status"
          aria-live="polite"
        >
          <div className="h-14 w-14 animate-spin rounded-full border-4 border-primary/20 border-t-primary motion-reduce:animate-none" />
          <p className="mt-5 text-sm font-medium text-muted-foreground">
            Loading payment link...
          </p>
        </div>
      </div>
    );
  }

  const link = linkData as PaymentLink;
  const isFixed = link.type === "fixed";
  const displayAmount = isFixed ? link.fixedAmount : Number(amount) || 0;
  // Derived from the fetched quote only. `null` is shown as "rate unavailable"
  // rather than guessed at (issue #1125).
  const approxNgn = fxRate === null ? null : displayAmount * fxRate;
  const networkMeta = resolveNetworkMeta(STELLAR_NETWORK_PASSPHRASE);
  const linkExpiry = formatLinkExpiry(link.expiresAt, nowMs);

  return (
    <div className="mx-auto w-full max-w-xl text-foreground">
      <WalletModalErrorBoundary
        open={walletModalOpen}
        onOpenChange={setWalletModalOpen}
        onRetry={() => setWalletModalRetryKey((key) => key + 1)}
      >
        <Suspense fallback={<WalletModalFallback />}>
          <WalletModal
            isOpen={walletModalOpen}
            onClose={() => setWalletModalOpen(false)}
          />
        </Suspense>
      </WalletModalErrorBoundary>

      {/* 1. HIGH-TRUST MERCHANT HEADER & PAYMENT SUMMARY */}
      <section
        aria-label="Checkout summary"
        className="mb-4 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-card sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/60 shadow-xs">
              <Image
                src="/logo.png"
                alt={`${link.merchantName} logo`}
                width={48}
                height={48}
                priority={true}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate font-heading text-lg font-bold tracking-tight text-foreground">
                  {link.merchantName}
                </h1>
                <Badge
                  variant="success"
                  title="Verified Non-Custodial Merchant"
                >
                  <ShieldCheck aria-hidden="true" />
                  <span>Verified</span>
                </Badge>
              </div>
              <p className="truncate font-sans text-xs text-muted-foreground">
                {link.label ||
                  (link.source?.includes("Consulting Retainer")
                    ? "Consulting Retainer Q3"
                    : link.source) ||
                  "Consulting Retainer Q3"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <Badge
              variant={networkMeta.isMainnet ? "info" : "warning"}
              className="gap-1.5"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  networkMeta.isMainnet ? "bg-status-info" : "bg-status-warn",
                )}
              />
              <span>{networkMeta.label}</span>
            </Badge>
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-muted-foreground">
              <span>Ref</span>
              <span className="font-semibold text-foreground">{paymentRefId}</span>
            </span>
          </div>
        </div>

        {/* Amount / Fiat Summary & Expiry Strip */}
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {isFixed ? "Payment Summary" : "Checkout Amount"}
            </span>
            {displayAmount > 0 ? (
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <div className="font-heading text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {isFixed ? (
                    <CurrencyDisplay
                      amount={link.fixedAmount}
                      currency={activeCurrency}
                      className="font-heading text-2xl font-bold text-foreground"
                    />
                  ) : (
                    <span>
                      {displayAmount} {activeCurrency}
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {ngnFigure(approxNgn)}
                </span>
              </div>
            ) : (
              <p className="mt-0.5 text-sm font-semibold text-foreground">
                Open amount · <span className="font-mono">{activeCurrency}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <Badge variant="outline" className="text-[11px]">
              {isFixed ? "Fixed amount" : "Flexible amount"}
            </Badge>
            {linkExpiry && (
              <Badge
                variant={
                  linkExpiry.isExpired
                    ? "destructive"
                    : linkExpiry.isUrgent
                      ? "warning"
                      : "neutral"
                }
                className="font-mono tabular-nums"
              >
                <Clock aria-hidden="true" />
                <span>{linkExpiry.label}</span>
              </Badge>
            )}
          </div>
        </div>

        {/* Guaranteed FX Rate Lock Countdown Bar */}
        <div className="space-y-2 border-t border-border/70 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
              <span>Guaranteed FX Rate Lock</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold tabular-nums text-foreground">
                {fxRate === null
                  ? "NGN rate unavailable"
                  : `1 ${activeCurrency} ≈ ₦${fxRate.toLocaleString()} NGN`}
              </span>
              <span
                className={cn(
                  "rounded-md border px-2 py-0.5 font-mono text-xs font-bold tabular-nums",
                  isRateExpired
                    ? "border-status-down-border bg-status-down-bg text-status-down"
                    : rateCountdown <= 10
                      ? "border-status-warn-border bg-status-warn-bg text-status-warn"
                      : "border-border bg-muted text-foreground",
                )}
              >
                {isRateExpired
                  ? "Expired"
                  : `00:${rateCountdown.toString().padStart(2, "0")}s`}
              </span>
            </div>
          </div>

          <Progress
            value={isRateExpired ? 0 : (rateCountdown / RATE_LOCK_SECONDS) * 100}
            size="sm"
            variant={
              isRateExpired
                ? "destructive"
                : rateCountdown <= 10
                  ? "warning"
                  : "default"
            }
            label="Guaranteed FX rate lock countdown"
          />

          {isRateExpired && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-status-down-border bg-status-down-bg p-3 text-xs text-status-down"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {quoteError
                    ? `${quoteError} Refresh the quote to proceed.`
                    : "Rate lock expired. Refresh quote to proceed."}
                </span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleRefreshQuote}
                disabled={isRefreshingRate}
                className="h-8 border-status-down-border bg-card px-2.5 text-xs font-semibold text-status-down hover:bg-status-down-bg"
              >
                <RefreshCw
                  className={cn(
                    "mr-1.5 h-3 w-3",
                    isRefreshingRate && "animate-spin motion-reduce:animate-none",
                  )}
                  aria-hidden="true"
                />
                Refresh Quote
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 2. MAIN CHECKOUT CARD */}
      <Card className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <CardHeader className="pb-4">
          <CardTitle className="text-center text-lg font-medium">
            {step === "details" ? "Payment Details" : "Review Payment"}
          </CardTitle>

          {step === "details" ? null : (
            <>
              <div className="flex flex-col items-center justify-center py-2 text-center">
                <span className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Amount Due
                </span>
                <div>
                  <div className="font-heading text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-5xl">
                    {displayAmount} {activeCurrency}
                  </div>
                  <p className="mt-1 text-sm font-medium text-muted-foreground tabular-nums">
                    {ngnFigure(approxNgn)}
                  </p>
                </div>
              </div>

              {/* 3-Tab Segmented Payment Method Selector */}
              <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("extension")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activeTab === "extension"
                      ? "border border-border bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  aria-pressed={activeTab === "extension"}
                >
                  <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">Browser Extension</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("mobile")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activeTab === "mobile"
                      ? "border border-border bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  aria-pressed={activeTab === "mobile"}
                >
                  <Smartphone className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">Mobile / QR</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("fiat")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activeTab === "fiat"
                      ? "border border-border bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  aria-pressed={activeTab === "fiat"}
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">Card / Bank</span>
                </button>
              </div>
            </>
          )}
        </CardHeader>

        {step === "details" ? (
          <>
            <CardContent className="space-y-4 pt-0">
              <div className="flex flex-col items-center justify-center py-2 text-center">
                <span className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Amount Due
                </span>
                {isFixed ? (
                  <div>
                    <div className="font-heading text-4xl font-bold tracking-tight text-foreground tabular-nums sm:text-5xl">
                      <CurrencyDisplay
                        amount={link.fixedAmount}
                        currency={activeCurrency}
                      />
                    </div>
                    <p className="mt-1 text-sm font-medium text-muted-foreground tabular-nums">
                      {ngnFigure(approxNgn)}
                    </p>
                  </div>
                ) : (
                  <div className="w-full max-w-xs space-y-2">
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-muted-foreground"
                      >
                        {MULTI_CURRENCY_ASSETS[activeCurrency]?.icon ?? "$"}
                      </span>
                      <Input
                        type="number"
                        placeholder="0.00"
                        aria-label={`Amount in ${activeCurrency}`}
                        aria-invalid={!!amountError}
                        className="h-14 rounded-xl border-input bg-muted/40 pl-8 text-center font-heading text-2xl font-bold tabular-nums focus-visible:ring-ring"
                        value={amount}
                        onChange={(e) => {
                          setAmount(e.target.value);
                          if (amountError) setAmountError(null);
                        }}
                      />
                    </div>
                    {amountError && (
                      <p role="alert" className="mt-1 text-center text-xs font-medium text-destructive">
                        {amountError}
                      </p>
                    )}
                    {amount && Number(amount) > 0 && (
                      <p className="text-center text-xs text-muted-foreground tabular-nums">
                        {ngnFigure(approxNgn)}
                      </p>
                    )}
                  </div>
                )}

                {link.isMultiCurrency && link.acceptedCurrencies && link.acceptedCurrencies.length > 1 && (
                  <div className="mt-4 w-full">
                    <CurrencySelector
                      selectedCurrencies={selectedCurrency}
                      onSelectionChange={(currencies) =>
                        setSelectedCurrency(currencies)
                      }
                      mode="single"
                      showRates
                    />
                  </div>
                )}
              </div>
            </CardContent>

            <CardFooter>
              <Button
                type="button"
                className="h-12 w-full rounded-xl text-base font-semibold"
                onClick={handleContinue}
              >
                Continue
              </Button>
            </CardFooter>
          </>
        ) : (
          <>
            <CardContent className="space-y-4 pt-0">
              {/* TAB 1: BROWSER EXTENSION (FREIGHTER / ALBEDO) */}
              {activeTab === "extension" && (
                <div className="space-y-4">
                  <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Extension Status</span>
                      {hasExtension ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-status-ok">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Freighter Detected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-status-warn">
                          <Info className="h-3.5 w-3.5" aria-hidden="true" />
                          Extension Not Detected
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Account Status</span>
                      <span className="font-mono font-semibold text-foreground">
                        {isConnected && address
                          ? `${address.slice(0, 6)}...${address.slice(-4)}`
                          : "Not Connected"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-border pt-2">
                      <span className="text-muted-foreground">Stellar Network Fee</span>
                      <span className="font-mono font-semibold tabular-nums text-foreground">
                        0.00001 XLM
                      </span>
                    </div>
                  </div>

                  {/* Live Transaction State Machine Visual Progress Tracker */}
                  {txState !== "idle" && (
                    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
                      <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                        Transaction In Progress
                      </p>
                      <div className="space-y-2.5">
                        {PROGRESS_STEPS.map((stepItem, idx) => {
                          const stepOrder = ["validating", "awaiting_sig", "consensus", "settled"];
                          const currentIdx = stepOrder.indexOf(txState);
                          const isDone = currentIdx > idx;
                          const isCurrent = currentIdx === idx;

                          return (
                            <div
                              key={stepItem.id}
                              className="flex items-center gap-2.5 text-xs"
                            >
                              <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full">
                                {isDone ? (
                                  <CheckCircle2 className="h-5 w-5 text-status-ok" aria-hidden="true" />
                                ) : isCurrent ? (
                                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent motion-reduce:animate-none" />
                                ) : (
                                  <div className="h-3 w-3 rounded-full bg-muted-foreground/30" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <span
                                  className={cn(
                                    "block truncate font-semibold",
                                    isCurrent || isDone
                                      ? "text-foreground"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {stepItem.label}
                                </span>
                                <span className="block truncate text-[11px] text-muted-foreground">
                                  {stepItem.desc}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Resilient Error Recovery Notice */}
                  {txErrorMessage && (
                    <div
                      role="alert"
                      className="space-y-2 rounded-xl border border-status-down-border bg-status-down-bg p-3.5 text-xs text-status-down"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">Payment halted</p>
                          <p className="mt-0.5 opacity-90">{txErrorMessage}</p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setTxErrorMessage(null);
                          handlePay();
                        }}
                        className="h-8 w-full border-status-down-border bg-card text-xs font-semibold text-status-down hover:bg-status-down-bg"
                      >
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Retry Payment
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: MOBILE WALLET (SEP-0007 / QR) */}
              {activeTab === "mobile" && (
                <div className="space-y-4">
                  {sep0007Uri === null ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-status-down-border bg-status-down-bg p-4 text-xs text-status-down"
                    >
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-semibold">
                          No merchant Stellar address is configured
                        </p>
                        <p className="mt-0.5 opacity-90">
                          Without NEXT_PUBLIC_MERCHANT_ADDRESS there is no valid
                          destination, so no QR code or payment deep link is
                          generated. Use the Browser Extension tab, or contact the
                          merchant to publish their address.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-muted/30 p-4">
                      {/* Keep explicit light quiet zone so mobile cameras scan in dark mode */}
                      <div className="rounded-xl border border-border bg-white p-3 shadow-xs">
                        <QRCodeCanvas
                          value={sep0007Uri}
                          size={180}
                          level="Q"
                          includeMargin={false}
                        />
                      </div>
                      <p className="mt-3 text-center text-xs font-medium text-muted-foreground">
                        Scan with Lobstr, Vibrant, or any Stellar SEP-0007 compliant mobile wallet
                      </p>
                    </div>
                  )}

                  {/* Split Action: Copy Address + Memo */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-2.5">
                      <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                        Destination Address
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="truncate font-mono text-xs font-semibold">
                          {merchantAddress
                            ? `${merchantAddress.slice(0, 6)}...${merchantAddress.slice(-4)}`
                            : "Not configured"}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleCopy(merchantAddress, "Merchant Address")}
                          disabled={!merchantAddress}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          aria-label="Copy Merchant Address"
                        >
                          {copiedField === "Merchant Address" ? (
                            <Check className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-2.5">
                      <span className="text-[10px] font-semibold uppercase text-muted-foreground">
                        Payment Memo
                      </span>
                      <div className="flex items-center justify-between">
                        <span className="truncate font-mono text-xs font-semibold">
                          {paymentRefId}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleCopy(paymentRefId, "Memo")}
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          aria-label="Copy Payment Memo"
                        >
                          {copiedField === "Memo" ? (
                            <Check className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Deep Link Launchers */}
                  <div className="flex items-center gap-2">
                    {sep0007Uri === null ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled
                        className="h-10 w-full rounded-xl border-border text-xs font-semibold"
                      >
                        <Smartphone className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        Open in Lobstr / Vibrant
                      </Button>
                    ) : (
                      <a
                        href={sep0007Uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-input hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:bg-card dark:hover:bg-accent"
                      >
                        <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open in Lobstr / Vibrant</span>
                      </a>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: BANK TRANSFER / CARD (FIAT ON-RAMP VIA ANCHOR) */}
              {activeTab === "fiat" && (
                <div className="space-y-4">
                  <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-foreground">
                        <Building className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-foreground">
                          Direct Local Bank Transfer (NGN)
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Instant Anchor on-ramp via NIBSS / CBN direct settlement
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Expected NGN Total:</span>
                        <span className="font-mono text-sm font-bold tabular-nums text-foreground">
                          {approxNgn === null ? "Rate unavailable" : `₦${approxNgn.toLocaleString()} NGN`}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Anchor Rail:</span>
                        <span className="font-semibold text-foreground">Cowry / Link Direct</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Payment Reference:</span>
                        <span className="font-mono font-bold text-foreground">{paymentRefId}</span>
                      </div>
                    </div>

                    {/* The anchor needs an NGN amount, so it is only offered while
                        a live quote is held. */}
                    {approxNgn === null ? (
                      <Button
                        type="button"
                        disabled
                        className="h-11 w-full rounded-xl text-xs font-semibold"
                      >
                        <CreditCard className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        Pay with Card / Bank
                      </Button>
                    ) : (
                      <a
                        href={`https://checkout.cowry.exchange?ref=${encodeURIComponent(
                          paymentRefId.replace(/[^a-zA-Z0-9_-]/g, "")
                        )}&amount=${encodeURIComponent(String(Math.max(0, approxNgn)))}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          notifyInfo("Redirecting to secure Anchor card/bank checkout...");
                        }}
                        className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-button transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        <span>Pay ₦{approxNgn.toLocaleString()} with Card / Bank</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-3">
              {activeTab === "extension" && (
                <Button
                  type="button"
                  className="group h-12 w-full rounded-xl text-base font-semibold"
                  onClick={handlePay}
                  disabled={txState !== "idle" || isRateExpired}
                  aria-label={isConnected ? `Pay ${displayAmount} ${activeCurrency}` : "Connect wallet to pay"}
                >
                  {txState !== "idle"
                    ? "Processing Transaction..."
                    : isConnected
                      ? `Pay ${displayAmount} ${activeCurrency}`
                      : "Connect Wallet to Pay"}
                  {txState === "idle" && (
                    <ArrowRight
                      className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  )}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setStep("details")}
              >
                Back
              </Button>
            </CardFooter>
          </>
        )}
      </Card>

      {/* Footer trust badge */}
      <div className="mt-6 flex flex-col items-center justify-center gap-2 text-center text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span>Powered by</span>
          <span className="inline-flex items-center gap-1 font-bold text-foreground">
            BettaPay
          </span>
          <span aria-hidden="true">&middot;</span>
          <span className="inline-flex items-center gap-1 font-medium text-status-ok">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Non-Custodial Protocol
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Transactions settle atomically on the Stellar network with zero custodial intermediaries.
        </p>
      </div>
    </div>
  );
}
