"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  Skeleton,
  Input,
} from "@/components/ui";
import { Button } from "@/components/ui";
import { ErrorBoundary, ErrorDisplay } from "@/components/shared";
import {
  RefreshCcw,
  TrendingUp,
  TrendingDown,
  ArrowRightLeft,
  ArrowRight,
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
        <Card
          data-testid="fx-rate-skeleton-card"
          className="lg:col-span-7 border border-border bg-card shadow-sm rounded-2xl overflow-hidden"
        >
          <CardContent className="p-6 space-y-6">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-52" />
              <Skeleton className="h-4 w-24 rounded" />
            </div>
            <Skeleton className="h-12 w-64 max-w-full" />
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border/60">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          </CardContent>
        </Card>
        <Card
          data-testid="fx-rate-skeleton-card"
          className="lg:col-span-5 border border-border bg-card shadow-sm rounded-2xl"
        >
          <CardHeader className="pb-3 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-56" />
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <div className="space-y-2">
              <Skeleton className="h-3 w-24" />
              <div className="flex gap-2">
                <Skeleton className="h-11 flex-1 rounded-xl" />
                <Skeleton className="h-11 w-[110px] rounded-xl" />
              </div>
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-7">
        <Card
          data-testid="fx-rate-skeleton-card"
          className="lg:col-span-4 border border-border bg-card shadow-sm rounded-2xl"
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-8 w-40 rounded-xl" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[240px] w-full rounded-xl" />
          </CardContent>
        </Card>
        <Card
          data-testid="fx-rate-skeleton-card"
          className="lg:col-span-3 border border-border bg-card shadow-sm rounded-2xl"
        >
          <CardHeader className="space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-56" />
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </CardContent>
        </Card>
      </div>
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
  } = useRates();
  const [lastRefresh] = useState("Just now");
  const notify = useNotify();
  const {
    alerts,
    markAlertTriggered,
    hydrateFromServer,
    evaluate,
  } = useRateAlertStore();

  const currentRate =
    typeof primaryRate === "number" && Number.isFinite(primaryRate)
      ? primaryRate
      : 1585;
  const hasRates = Array.isArray(ratesData) && ratesData.length > 0;
  const showRatesSkeleton = ratesLoading || (ratesFetching && !hasRates);

  // Selected active chart pair
  const [activeChartPair, setActiveChartPair] = useState<"USDC/NGN" | "EURC/NGN">("USDC/NGN");

  // Restore alerts from the backend on boot
  useEffect(() => {
    void hydrateFromServer();
  }, [hydrateFromServer]);

  // Evaluate alerts on rate update
  useEffect(() => {
    if (!currentRate || isNaN(currentRate)) return;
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

  // Conversion calculator state
  const [convertAmount, setConvertAmount] = useState("1000");
  const [fromCurrency, setFromCurrency] = useState("USDC");
  const [isExecuting, setIsExecuting] = useState(false);
  const [conversionSuccess, setConversionSuccess] = useState(false);

  const rawInput = parseFloat(convertAmount) || 0;
  const feePercent = 0.5;
  const feeUsdc = rawInput * (feePercent / 100);
  const netUsdc = Math.max(0, rawInput - feeUsdc);
  const estimatedOutputNgn = currentRate ? netUsdc * currentRate : 0;

  const handleExecuteConversion = () => {
    if (rawInput <= 0) {
      notify.error("Please enter a valid amount to convert");
      return;
    }
    setIsExecuting(true);
    setTimeout(() => {
      setIsExecuting(false);
      setConversionSuccess(true);
      notify.success(
        `Successfully converted ${convertAmount} ${fromCurrency} to ₦${estimatedOutputNgn.toLocaleString(undefined, { maximumFractionDigits: 0 })} NGN`
      );
    }, 1000);
  };

  return (
    <div className="space-y-8 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold tracking-widest text-primary uppercase font-mono">
              Soroban FX Protocol
            </span>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              Live Stellar Oracle
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-heading font-bold text-foreground mt-1">
            FX & Real-Time Conversions
          </h1>
          <p className="text-muted-foreground text-xs sm:text-sm mt-1 max-w-2xl">
            Institutional-grade crypto-to-fiat exchange rates, guaranteed settlement quotes, and automated target execution triggers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={refetch}
            disabled={showRatesSkeleton}
            className="border-border rounded-xl h-9 px-3.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <RefreshCcw className="w-3.5 h-3.5 mr-1.5" /> Refresh Rates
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
          {/* Primary Rate & Instant Conversion Studio */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Primary Market Card */}
            <Card className="lg:col-span-7 border border-primary/25 bg-gradient-to-br from-amber-50/70 via-card to-card dark:from-amber-950/20 dark:via-card dark:to-card shadow-sm rounded-2xl flex flex-col justify-between overflow-hidden">
              <CardContent className="p-6 relative space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
                      Spot Rate · Stellar Anchor Feed
                    </span>
                    <span className="text-[10px] font-mono text-muted-foreground bg-muted/60 px-2 py-0.5 rounded border border-border/50">
                      Updated {lastRefresh}
                    </span>
                  </div>

                  <div className="flex items-baseline gap-3">
                    {ratesLoading ? (
                      <p className="text-4xl sm:text-5xl font-heading font-bold text-foreground animate-pulse">
                        Loading...
                      </p>
                    ) : (
                      <p className="text-4xl sm:text-5xl font-heading font-bold text-foreground tabular-nums tracking-tight">
                        ₦{currentRate.toLocaleString()}
                        <span className="text-lg font-sans font-normal text-muted-foreground ml-2">
                          / USDC
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {/* 24h High/Low and Trend stats */}
                <div className="grid grid-cols-3 gap-3 pt-4 border-t border-border/60">
                  <div className="p-3 rounded-xl bg-card border border-border/70 space-y-1">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block font-mono">
                      24h Change
                    </span>
                    <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>+1.64%</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-card border border-border/70 space-y-1">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block font-mono">
                      24h High
                    </span>
                    <span className="text-xs font-bold text-foreground font-mono">
                      ₦1,620.00
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-card border border-border/70 space-y-1">
                    <span className="text-[10px] uppercase font-semibold text-muted-foreground block font-mono">
                      24h Low
                    </span>
                    <span className="text-xs font-bold text-foreground font-mono">
                      ₦1,565.00
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Instant Conversion & Fee Transparency Studio */}
            <Card className="lg:col-span-5 border border-border bg-card shadow-sm rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold text-foreground flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-primary" /> Instant FX Quote & Swap
                </CardTitle>
                <CardDescription>
                  Preview real-time rates with zero hidden spread
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 pt-0">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground">You Convert</label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={convertAmount}
                      onChange={(e) => setConvertAmount(e.target.value)}
                      className="h-11 border-input rounded-xl bg-muted/40 font-bold font-mono text-lg"
                    />
                    <Select
                      value={fromCurrency}
                      onValueChange={(val) => val && setFromCurrency(val)}
                    >
                      <SelectTrigger className="w-[110px] h-11 border-border rounded-xl font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USDC">USDC</SelectItem>
                        <SelectItem value="EURC">EURC</SelectItem>
                        <SelectItem value="XLM">XLM</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-muted/40 border border-border/60 space-y-2 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Spot Oracle Rate</span>
                    <span className="font-semibold text-foreground font-mono">
                      ₦{currentRate.toLocaleString()} / {fromCurrency}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Anchor Protocol Fee ({feePercent}%)</span>
                    <span className="font-semibold text-foreground font-mono">
                      ${feeUsdc.toFixed(2)} {fromCurrency}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-foreground pt-2 border-t border-border/60">
                    <span>Estimated Receive</span>
                    <span className="text-primary text-sm font-mono">
                      ₦{estimatedOutputNgn.toLocaleString(undefined, { maximumFractionDigits: 0 })} NGN
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handleExecuteConversion}
                  disabled={isExecuting || !currentRate}
                  className="w-full bg-primary hover:bg-primary-hover text-primary-foreground font-semibold rounded-xl h-11 text-xs shadow-button"
                >
                  {isExecuting ? "Executing Soroban Swap..." : "Execute Conversion"}
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Interactive Chart & Market Pairs */}
          <div className="grid gap-6 lg:grid-cols-7">
            <Card className="lg:col-span-4 border border-border bg-card shadow-sm rounded-2xl">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-base font-semibold text-foreground">
                  {activeChartPair} &mdash; 7-Day Market Trend
                </CardTitle>
                <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl text-xs font-semibold">
                  <button
                    onClick={() => setActiveChartPair("USDC/NGN")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg transition-all",
                      activeChartPair === "USDC/NGN"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    USDC/NGN
                  </button>
                  <button
                    onClick={() => setActiveChartPair("EURC/NGN")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg transition-all",
                      activeChartPair === "EURC/NGN"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    EURC/NGN
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                <ErrorBoundary>
                  <FxRateChart height={240} />
                </ErrorBoundary>
              </CardContent>
            </Card>

            <Card className="lg:col-span-3 border border-border bg-card shadow-sm rounded-2xl">
              <CardHeader>
                <CardTitle className="text-base font-semibold text-foreground">
                  Cross-Border Anchor Pairs
                </CardTitle>
                <CardDescription>Live spreads on African payment corridors</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {[
                  { from: "USDC", to: "NGN", rate: "₦1,585.00", change: "+1.64%", trend: "up" },
                  { from: "EURC", to: "NGN", rate: "₦1,720.50", change: "+0.85%", trend: "up" },
                  { from: "USDC", to: "KES", rate: "KSh 132.40", change: "-0.22%", trend: "down" },
                  { from: "USDC", to: "GHS", rate: "GH₵ 15.60", change: "+0.15%", trend: "up" },
                ].map((pair) => (
                  <div
                    key={`${pair.from}-${pair.to}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-border/70 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-xs font-bold text-primary font-mono">
                        {pair.from}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-foreground">
                          {pair.from}/{pair.to}
                        </p>
                        <p className="text-[11px] font-mono text-muted-foreground">{pair.rate}</p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "text-[11px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1",
                        pair.trend === "up"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-destructive/10 text-destructive"
                      )}
                    >
                      {pair.trend === "up" ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {pair.change}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <RateAlertsPanel />

      {/* Success Dialog */}
      <Dialog open={conversionSuccess} onOpenChange={setConversionSuccess}>
        <DialogContent className="sm:max-w-xs text-center">
          <DialogHeader>
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center mx-auto mb-2">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <DialogTitle>Conversion Executed</DialogTitle>
            <DialogDescription>
              Converted {convertAmount} {fromCurrency} to ₦{estimatedOutputNgn.toLocaleString(undefined, { maximumFractionDigits: 0 })} NGN.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button className="w-full bg-primary text-primary-foreground font-semibold" onClick={() => setConversionSuccess(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
