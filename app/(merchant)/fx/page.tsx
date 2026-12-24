"use client";

import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Skeleton,
  Input,
  Label,
  Badge,
} from "@/components/ui";
import { Button } from "@/components/ui";
import { EmptyState, ErrorBoundary, ErrorDisplay } from "@/components/shared";
import {
  RefreshCcw,
  TrendingUp,
  TrendingDown,
  ArrowRightLeft,
  ArrowRight,
  ArrowUpDown,
  Coins,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotify } from "@/lib/hooks/useNotify";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatDate, formatFiat, formatNumber, formatRate } from "@/lib/utils/format";
import { useRates } from "@/lib/api/hooks";
import { useRateAlertStore } from "@/lib/store/rateAlertStore";
import { RateAlertsPanel } from "@/components/fx/RateAlertsPanel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui";

const FxRateChart = dynamic(() => import("@/components/charts/FxRateChart"), {
  ssr: false,
  loading: () => <Skeleton className="h-[240px] w-full rounded-xl" />,
});

const SOURCE_ASSETS = ["USDC", "EURC", "XLM"] as const;
const CHART_PAIRS = ["USDC/NGN", "EURC/NGN"] as const;
const FEE_PERCENT = 0.5;
const FEE_RATE = FEE_PERCENT / 100;

const isUsableRate = (rate: unknown): rate is number =>
  typeof rate === "number" && Number.isFinite(rate) && rate > 0;

const parseAmount = (value: string) => Math.max(0, parseFloat(value) || 0);

/** Plain string for a number input: fixed precision, no trailing zeros or exponent. */
const toInputValue = (value: number, decimals: number) =>
  value > 0 ? value.toFixed(decimals).replace(/\.?0+$/, "") : "";

function RateChange({ change, className }: { change: number; className?: string }) {
  if (!Number.isFinite(change)) return null;
  const isDown = change < 0;
  const Icon = isDown ? TrendingDown : TrendingUp;
  return (
    <Badge variant={isDown ? "error" : "success"} className={cn("tabular-nums", className)}>
      <Icon aria-hidden="true" />
      {change > 0 ? "+" : ""}
      {formatNumber(change, undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
    </Badge>
  );
}

function FxRatesSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading live FX rates"
      data-testid="fx-rates-skeleton"
      className="space-y-6"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
          <Card data-testid="fx-rate-skeleton-card" className="rounded-2xl">
            <CardContent className="space-y-6 sm:px-6 sm:py-2">
              <div className="space-y-2">
                <Skeleton className="h-3 w-52 max-w-full" />
                <Skeleton className="h-12 w-64 max-w-full" />
              </div>
              <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-xl sm:h-16" />
                ))}
              </div>
            </CardContent>
          </Card>
          <Card data-testid="fx-rate-skeleton-card" className="flex-1 rounded-2xl">
            <CardHeader>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-56 max-w-full" />
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </CardContent>
          </Card>
        </div>
        <Card data-testid="fx-rate-skeleton-card" className="rounded-2xl lg:col-span-5">
          <CardHeader>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </CardHeader>
          <CardContent className="space-y-4">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            ))}
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
      <Card data-testid="fx-rate-skeleton-card" className="rounded-2xl">
        <CardHeader>
          <Skeleton className="h-5 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-[240px] w-full rounded-xl" />
        </CardContent>
      </Card>
    </div>
  );
}

export default function FxRatesPage() {
  const {
    data: ratesData,
    primaryRate,
    isLoading: ratesLoading,
    isFetching: ratesFetching,
    error: ratesError,
    refetch,
    updatedAt,
  } = useRates();
  const notify = useNotify();
  const {
    alerts,
    markAlertTriggered,
    hydrateFromServer,
    evaluate,
  } = useRateAlertStore();

  // `null` when the feed has no usable USDC/NGN rate: nothing on this page may
  // quote, convert or trigger alerts against a made-up number.
  const currentRate = isUsableRate(primaryRate) ? primaryRate : null;
  const hasRates = Array.isArray(ratesData) && ratesData.length > 0;
  const showRatesSkeleton = ratesLoading || (ratesFetching && !hasRates);

  // Selected active chart pair
  const [activeChartPair, setActiveChartPair] = useState<(typeof CHART_PAIRS)[number]>("USDC/NGN");

  // Restore alerts from the backend on boot
  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  // Evaluate alerts on rate update
  useEffect(() => {
    if (currentRate === null) return;
    if (alerts.length === 0) return;

    if (alerts.some((a) => a.synced && a.enabled)) {
      void evaluate("USDC/NGN", currentRate);
    }

    alerts.forEach((alert) => {
      if (alert.synced) return;
      if (!alert.enabled || alert.triggered) return;
      if (alert.pair !== "USDC/NGN") return;

      const isMet =
        (alert.condition === "above" && currentRate >= alert.target) ||
        (alert.condition === "below" && currentRate <= alert.target);

      if (isMet) {
        markAlertTriggered(alert.id);
        notify.info(
          `Rate alert met: ${alert.pair} is ${alert.condition} ₦${alert.target.toLocaleString()} (Current: ₦${currentRate.toLocaleString()})`
        );
      }
    });
  }, [currentRate, alerts, markAlertTriggered, notify, evaluate]);

  const ratesBoard = (ratesData ?? []).filter((r) => isUsableRate(r.rate));
  const primaryPair = ratesBoard.find((r) => r.from === "USDC" && r.to === "NGN");

  // Conversion calculator state. Only the side last edited is stored; the other
  // is derived, so the two fields can never disagree when the rate moves.
  const [entry, setEntry] = useState<{ side: "send" | "receive"; value: string }>({
    side: "send",
    value: "1000",
  });
  const [fromCurrency, setFromCurrency] = useState("USDC");
  const [isExecuting, setIsExecuting] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [conversionSuccess, setConversionSuccess] = useState(false);
  const executeTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(executeTimer.current), []);

  const quoteRate =
    fromCurrency === "USDC"
      ? currentRate
      : (ratesBoard.find((r) => r.from === fromCurrency && r.to === "NGN")?.rate ?? null);

  const netRate = quoteRate === null ? null : quoteRate * (1 - FEE_RATE);
  const entered = parseAmount(entry.value);
  const sendAmount = entry.side === "send" ? entered : netRate ? entered / netRate : 0;
  const receiveAmount = entry.side === "receive" ? entered : netRate ? entered * netRate : 0;
  const feeAmount = sendAmount * FEE_RATE;

  const sendValue = entry.side === "send" ? entry.value : toInputValue(sendAmount, 7);
  const receiveValue = entry.side === "receive" ? entry.value : toInputValue(receiveAmount, 2);

  const formatAsset = (amount: number) =>
    `${formatNumber(amount, undefined, { minimumFractionDigits: 2, maximumFractionDigits: 7 })} ${fromCurrency}`;

  const handleExecuteConversion = () => {
    if (sendAmount <= 0) {
      notify.error("Please enter a valid amount to convert");
      return;
    }
    // Snapshot the quote so the receipt matches what was submitted even if the
    // rate refreshes meanwhile.
    const summary = `${formatAsset(sendAmount)} to ${formatFiat(receiveAmount, "NGN")}`;
    setIsExecuting(true);
    executeTimer.current = setTimeout(() => {
      setIsExecuting(false);
      setReceipt(summary);
      setConversionSuccess(true);
      notify.success(`Successfully converted ${summary}`);
    }, 1000);
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Soroban FX Protocol
            </span>
            <Badge variant="success">Live Stellar Oracle</Badge>
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold text-foreground sm:text-3xl">
            FX & Real-Time Conversions
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Institutional-grade crypto-to-fiat exchange rates, guaranteed settlement quotes, and automated target execution triggers.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {updatedAt ? (
            <span className="text-xs tabular-nums text-muted-foreground">
              Updated{" "}
              <time dateTime={new Date(updatedAt).toISOString()}>
                {formatDate(updatedAt, undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </time>
            </span>
          ) : null}
          <Button
            variant="outline"
            onClick={refetch}
            disabled={showRatesSkeleton || ratesFetching}
            aria-busy={ratesFetching || undefined}
          >
            <RefreshCcw
              className={cn(ratesFetching && "animate-spin motion-reduce:animate-none")}
              aria-hidden="true"
            />
            Refresh Rates
          </Button>
        </div>
      </div>

      {ratesError ? (
        <ErrorDisplay
          message={`Failed to load live FX rates. ${ratesError}`}
          onRetry={refetch}
          retryLabel="Retry"
        />
      ) : showRatesSkeleton ? (
        <FxRatesSkeleton />
      ) : (
        <>
          {/* Live rates beside the instant converter */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              {/* Primary Market Card */}
              <Card className="rounded-2xl">
                <CardContent className="space-y-6 sm:px-6 sm:py-2">
                  <div>
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Spot Rate · Stellar Anchor Feed
                    </h2>
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-2">
                      <p className="font-heading text-4xl font-bold tabular-nums tracking-tight text-foreground sm:text-5xl">
                        {currentRate === null ? "Unavailable" : formatRate(currentRate, "NGN")}
                        {currentRate !== null && (
                          <span className="ml-2 font-sans text-lg font-normal text-muted-foreground">
                            / USDC
                          </span>
                        )}
                      </p>
                      {primaryPair && <RateChange change={primaryPair.change} className="self-center" />}
                    </div>
                  </div>

                  {/* Spread between the spot rate and what a merchant receives */}
                  <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                    {[
                      {
                        label: `Rate after ${FEE_PERCENT}% fee`,
                        value: currentRate === null ? "—" : formatRate(currentRate * (1 - FEE_RATE), "NGN"),
                      },
                      {
                        label: "Spread per USDC",
                        value: currentRate === null ? "—" : formatRate(currentRate * FEE_RATE, "NGN"),
                      },
                      {
                        label: "₦1,000 buys",
                        value:
                          currentRate === null
                            ? "—"
                            : `${formatNumber(1000 / currentRate, undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 })} USDC`,
                      },
                    ].map(({ label, value }) => (
                      <div
                        key={label}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 sm:block sm:space-y-1"
                      >
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </CardContent>
              </Card>

              <Card className="flex-1 rounded-2xl">
                <CardHeader>
                  <CardTitle>Cross-Border Anchor Pairs</CardTitle>
                  <CardDescription>Live rates on African payment corridors</CardDescription>
                </CardHeader>
                <CardContent>
                  {ratesBoard.length === 0 ? (
                    <EmptyState
                      icon={Coins}
                      compact
                      title="No live pairs"
                      description="Currency pairs will appear here once the rate feed publishes them."
                    />
                  ) : (
                    <ul aria-label="Live currency pairs" className="grid gap-3 sm:grid-cols-2">
                      {ratesBoard.map((pair) => (
                        <li
                          key={`${pair.from}-${pair.to}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 transition-colors hover:bg-muted"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {pair.from}/{pair.to}
                            </p>
                            <p className="text-xs text-muted-foreground">1 {pair.from}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <p className="text-sm font-semibold tabular-nums text-foreground">
                              {formatRate(pair.rate, pair.to)}
                            </p>
                            <RateChange change={pair.change} />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Instant Conversion & Fee Transparency Studio */}
            <Card className="rounded-2xl lg:col-span-5">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowRightLeft className="size-4 text-muted-foreground" aria-hidden="true" />
                  Instant FX Quote & Swap
                </CardTitle>
                <CardDescription>Edit either amount; the other updates instantly</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="fx-send">You convert</Label>
                    <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                      <Input
                        id="fx-send"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder="0"
                        value={sendValue}
                        disabled={isExecuting}
                        onChange={(e) => setEntry({ side: "send", value: e.target.value })}
                        inputSize="lg"
                        numeric
                        className="font-semibold"
                      />
                      <Select
                        value={fromCurrency}
                        disabled={isExecuting}
                        onValueChange={(val) => val && setFromCurrency(val)}
                      >
                        <SelectTrigger
                          size="lg"
                          aria-label="Currency to convert"
                          className="w-full font-semibold"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SOURCE_ASSETS.map((asset) => (
                            <SelectItem key={asset} value={asset}>
                              {asset}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex justify-center" aria-hidden="true">
                    <span className="flex size-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
                      <ArrowUpDown className="size-4" />
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="fx-receive">You receive</Label>
                    <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                      <Input
                        id="fx-receive"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="any"
                        placeholder="0"
                        value={receiveValue}
                        disabled={isExecuting || quoteRate === null}
                        onChange={(e) => setEntry({ side: "receive", value: e.target.value })}
                        inputSize="lg"
                        numeric
                        className="font-semibold"
                      />
                      <span className="flex h-12 items-center rounded-lg border border-border bg-muted px-3 text-sm font-semibold text-foreground">
                        NGN
                      </span>
                    </div>
                  </div>
                </div>

                {quoteRate === null ? (
                  <p
                    role="status"
                    className="rounded-xl border border-status-warn-border bg-status-warn-bg p-3 text-xs text-status-warn"
                  >
                    No live {fromCurrency}/NGN rate is available right now, so this conversion can&apos;t be quoted.
                  </p>
                ) : (
                  <dl className="space-y-2 rounded-xl border border-border bg-background p-3.5 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Spot oracle rate</dt>
                      <dd className="text-right font-semibold tabular-nums text-foreground">
                        {formatRate(quoteRate, "NGN")} / {fromCurrency}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Anchor protocol fee ({FEE_PERCENT}%)</dt>
                      <dd className="text-right font-semibold tabular-nums text-foreground">
                        {formatAsset(feeAmount)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-border pt-2 text-sm font-semibold text-foreground">
                      <dt>Estimated receive</dt>
                      <dd className="text-right tabular-nums">{formatFiat(receiveAmount, "NGN")}</dd>
                    </div>
                  </dl>
                )}

                <Button
                  onClick={handleExecuteConversion}
                  disabled={quoteRate === null}
                  loading={isExecuting}
                  loadingText="Executing Soroban Swap..."
                  className="w-full font-semibold"
                >
                  Execute Conversion
                  <ArrowRight aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-2xl">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>{activeChartPair} &mdash; Market Trend</CardTitle>
              <div
                role="group"
                aria-label="Chart currency pair"
                className="inline-flex items-center rounded-lg border border-border bg-muted p-0.5"
              >
                {CHART_PAIRS.map((pair) => (
                  <Button
                    key={pair}
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-pressed={activeChartPair === pair}
                    onClick={() => setActiveChartPair(pair)}
                    className={cn(
                      activeChartPair === pair && "bg-card text-foreground shadow-xs hover:bg-card",
                    )}
                  >
                    {pair}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <ErrorBoundary>
                <FxRateChart height={240} pairLabel={activeChartPair} />
              </ErrorBoundary>
            </CardContent>
          </Card>
        </>
      )}

      <RateAlertsPanel />

      {/* Success Dialog */}
      <Dialog open={conversionSuccess} onOpenChange={setConversionSuccess}>
        <DialogContent className="text-center sm:max-w-xs">
          <DialogHeader className="items-center pe-0 text-center">
            <div className="mb-2 flex size-12 items-center justify-center rounded-full border border-status-ok-border bg-status-ok-bg text-status-ok">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </div>
            <DialogTitle>Conversion Executed</DialogTitle>
            <DialogDescription className="tabular-nums">Converted {receipt}.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button className="w-full font-semibold" onClick={() => setConversionSuccess(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
