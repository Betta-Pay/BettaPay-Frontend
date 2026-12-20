"use client";

import { useState, useEffect, useCallback, useRef, memo } from "react";
import { cn } from "@/lib/utils";
import { Check, TrendingUp, TrendingDown, Loader2 } from "lucide-react";
import { MULTI_CURRENCY_ASSETS, MOCK_RATES, USE_MOCK_RATE_DATA } from "@/lib/utils/constants";
import { apiClient } from "@/lib/api/axios";
import { useEnabledAssets } from "@/lib/assets/hooks";
import type { SupportedAsset } from "@/lib/assets/types";
import {
  AssetGridSkeleton,
  AssetLoadError,
  UnsupportedAssetBanner,
} from "@/components/assets/AssetPickerStates";

export interface CurrencySelectorProps {
  selectedCurrencies: string[];
  onSelectionChange: (currencies: string[]) => void;
  mode?: "single" | "multi";
  disabled?: boolean;
  className?: string;
  showRates?: boolean;
  /** Optional transaction amount used to preview converted value per asset. */
  amount?: number;
}

interface RateQuote {
  rate: number;
  quoteCurrency: "USD" | "NGN";
  trend?: "up" | "down";
}

interface RatesApiResponse {
  rates?: Array<{
    from?: string;
    to?: string;
    rate?: number;
    trend?: "up" | "down";
  }>;
  usdcNgn?: number;
}

interface CurrencyCardProps {
  asset: SupportedAsset;
  selected: boolean;
  mode: "single" | "multi";
  quote: RateQuote | null;
  rateLoading: boolean;
  amount?: number;
  tabIndex: number;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => void;
  disabled: boolean;
  showRate: boolean;
}

function formatRatePreview(quote: RateQuote): string {
  if (quote.quoteCurrency === "NGN") {
    return `₦${quote.rate.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  return `$${quote.rate.toFixed(4)}`;
}

function formatConvertedPreview(amount: number, quote: RateQuote): string {
  const converted = amount * quote.rate;
  if (quote.quoteCurrency === "NGN") {
    return `≈ ₦${Math.round(converted).toLocaleString()} NGN`;
  }
  return `≈ $${converted.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} USD`;
}

const CurrencyCard = memo(function CurrencyCard({
  asset,
  selected,
  mode,
  quote,
  rateLoading,
  amount,
  tabIndex,
  buttonRef,
  onClick,
  onKeyDown,
  disabled,
  showRate,
}: CurrencyCardProps) {
  const { code } = asset;
  // The glyph is presentation only; assets the admin added later fall back to
  // their first letter instead of being hidden.
  const icon = MULTI_CURRENCY_ASSETS[code]?.icon ?? code.charAt(0);
  const showConverted =
    typeof amount === "number" && Number.isFinite(amount) && amount > 0 && quote !== null;

  return (
    <button
      ref={buttonRef}
      type="button"
      role={mode === "single" ? "radio" : "checkbox"}
      aria-checked={selected}
      tabIndex={tabIndex}
      disabled={disabled}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 outline-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        selected
          ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/30"
          : "border-border bg-card hover:border-input hover:bg-muted/40",
        disabled && "cursor-not-allowed opacity-50",
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-base font-bold transition-colors",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-border bg-muted/60 text-foreground group-hover:bg-muted",
        )}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1 pr-5">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-foreground">{code}</span>
          <span className="truncate text-xs text-muted-foreground">{asset.name}</span>
        </div>
        {showRate && (
          <div className="mt-0.5 min-h-[1rem]">
            {rateLoading ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>Loading rate...</span>
              </span>
            ) : quote !== null ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] tabular-nums">
                <span className="text-muted-foreground">
                  1 {code} ≈ {formatRatePreview(quote)}
                </span>
                {showConverted && (
                  <span className="font-semibold text-foreground">
                    {formatConvertedPreview(amount, quote)}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[11px] text-muted-foreground">Rate unavailable</span>
            )}
          </div>
        )}
      </div>

      <span
        aria-hidden="true"
        className={cn(
          "absolute top-3 right-3 flex h-4 w-4 shrink-0 items-center justify-center border transition-colors",
          mode === "single" ? "rounded-full" : "rounded-[4px]",
          selected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-background group-hover:border-foreground/40",
        )}
      >
        {selected && <Check className="h-2.5 w-2.5 stroke-[3]" />}
      </span>
    </button>
  );
});

export function CurrencySelector({
  selectedCurrencies,
  onSelectionChange,
  mode = "multi",
  disabled = false,
  className,
  showRates = true,
  amount,
}: CurrencySelectorProps) {
  const assetsQuery = useEnabledAssets();
  const assets = assetsQuery.data;
  const [quotes, setQuotes] = useState<Record<string, RateQuote>>({});
  const [ratesLoading, setRatesLoading] = useState(showRates);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchRates = useCallback(async () => {
    if (!showRates) {
      setQuotes({});
      setRatesLoading(false);
      return;
    }

    setRatesLoading(true);

    if (USE_MOCK_RATE_DATA) {
      try {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const nextQuotes: Record<string, RateQuote> = {};
        for (const code of Object.keys(MULTI_CURRENCY_ASSETS)) {
          const base = MOCK_RATES[code] ?? 1.0;
          const jitter = 1 + (Math.random() - 0.5) * 0.02;
          nextQuotes[code] = {
            rate: base * jitter,
            quoteCurrency: "USD",
            trend: Math.random() > 0.5 ? "up" : "down",
          };
        }
        if (mountedRef.current) {
          setQuotes(nextQuotes);
        }
      } catch {
        const fallbackQuotes: Record<string, RateQuote> = {};
        for (const [code, rate] of Object.entries(MOCK_RATES)) {
          fallbackQuotes[code] = { rate, quoteCurrency: "USD" };
        }
        if (mountedRef.current) {
          setQuotes(fallbackQuotes);
        }
      } finally {
        if (mountedRef.current) {
          setRatesLoading(false);
        }
      }
      return;
    }

    try {
      const response = await apiClient.get<RatesApiResponse>("/api/rates");
      if (!mountedRef.current) return;
      const payload = response?.data;
      const nextQuotes: Record<string, RateQuote> = {};
      const rows = Array.isArray(payload?.rates) ? payload.rates : [];

      for (const row of rows) {
        if (!row?.from || typeof row.rate !== "number" || !Number.isFinite(row.rate) || row.rate <= 0) {
          continue;
        }
        if (row.to === "USD") {
          nextQuotes[row.from] = {
            rate: row.rate,
            quoteCurrency: "USD",
            trend: row.trend,
          };
        } else if (row.to === "NGN" && !nextQuotes[row.from]) {
          nextQuotes[row.from] = {
            rate: row.rate,
            quoteCurrency: "NGN",
            trend: row.trend,
          };
        }
      }

      if (
        !nextQuotes.USDC &&
        typeof payload?.usdcNgn === "number" &&
        Number.isFinite(payload.usdcNgn) &&
        payload.usdcNgn > 0
      ) {
        nextQuotes.USDC = {
          rate: payload.usdcNgn,
          quoteCurrency: "NGN",
        };
      }

      if (mountedRef.current) {
        setQuotes(nextQuotes);
      }
    } catch {
      if (mountedRef.current) {
        setQuotes({});
      }
    } finally {
      if (mountedRef.current) {
        setRatesLoading(false);
      }
    }
  }, [showRates]);

  useEffect(() => {
    void fetchRates();
    if (!showRates) return;
    const interval = setInterval(() => void fetchRates(), 30_000);
    return () => clearInterval(interval);
  }, [fetchRates, showRates]);

  const handleToggle = useCallback(
    (code: string) => {
      if (disabled) return;

      if (mode === "single") {
        onSelectionChange([code]);
        return;
      }

      if (selectedCurrencies.includes(code)) {
        if (selectedCurrencies.length <= 1) return;
        onSelectionChange(selectedCurrencies.filter((c) => c !== code));
      } else {
        onSelectionChange([...selectedCurrencies, code]);
      }
    },
    [disabled, mode, onSelectionChange, selectedCurrencies],
  );

  const handleCardKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      if (!assets || assets.length === 0 || disabled) return;

      let nextIndex: number | null = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIndex = (index + 1) % assets.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIndex = (index - 1 + assets.length) % assets.length;
      } else if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = assets.length - 1;
      }

      if (nextIndex === null) return;
      event.preventDefault();
      const targetAsset = assets[nextIndex];
      if (!targetAsset) return;
      if (mode === "single") {
        onSelectionChange([targetAsset.code]);
      }
      buttonRefs.current[nextIndex]?.focus();
    },
    [assets, disabled, mode, onSelectionChange],
  );

  // Anything selected that the backend no longer lists as enabled.
  const unsupported = assets
    ? selectedCurrencies.filter((code) => !assetsQuery.codes.has(code))
    : [];

  // A failed refetch must not keep serving the previous list as if it were
  // current, so an error replaces the grid outright.
  if (assetsQuery.isError) {
    return (
      <div className={cn("space-y-3", className)}>
        <AssetLoadError onRetry={() => void assetsQuery.refetch()} />
      </div>
    );
  }

  if (!assets) {
    return (
      <div className={cn("space-y-3", className)}>
        <AssetGridSkeleton />
      </div>
    );
  }

  const hasSelectedInAssets = assets.some((a) => selectedCurrencies.includes(a.code));

  return (
    <div className={cn("space-y-3", className)}>
      <UnsupportedAssetBanner
        codes={unsupported}
        onRemove={() => onSelectionChange(selectedCurrencies.filter((c) => assetsQuery.codes.has(c)))}
      />
      <div
        role={mode === "single" ? "radiogroup" : "group"}
        aria-label={mode === "single" ? "Select payment currency" : "Select accepted currencies"}
        className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {assets.map((asset, index) => {
          const isSelected = selectedCurrencies.includes(asset.code);
          const tabIndex =
            mode === "multi"
              ? 0
              : isSelected || (!hasSelectedInAssets && index === 0)
                ? 0
                : -1;

          return (
            <CurrencyCard
              key={asset.code}
              asset={asset}
              selected={isSelected}
              mode={mode}
              quote={quotes[asset.code] ?? null}
              rateLoading={ratesLoading}
              amount={amount}
              tabIndex={tabIndex}
              buttonRef={(el) => {
                buttonRefs.current[index] = el;
              }}
              onClick={() => handleToggle(asset.code)}
              onKeyDown={(event) => handleCardKeyDown(event, index)}
              disabled={disabled}
              showRate={showRates}
            />
          );
        })}
      </div>

      {USE_MOCK_RATE_DATA && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-status-warn-border bg-status-warn-bg px-3 py-1.5 text-xs font-medium text-status-warn"
        >
          <span className="inline-block h-2 w-2 rounded-full bg-status-warn" aria-hidden="true" />
          <span>Using sample rates</span>
        </div>
      )}

      {mode === "multi" && selectedCurrencies.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Selected:</span>
          {selectedCurrencies.map((code) => {
            const icon = MULTI_CURRENCY_ASSETS[code]?.icon ?? code.charAt(0);
            const trend = quotes[code]?.trend;
            const isUnsupported = unsupported.includes(code);
            return (
              <span
                key={code}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
                  isUnsupported
                    ? "border-status-down-border bg-status-down-bg text-status-down line-through"
                    : "border-border bg-secondary text-secondary-foreground",
                )}
              >
                <span aria-hidden="true">{icon}</span>
                <span>{code}</span>
                {isUnsupported && <span className="sr-only"> (unsupported)</span>}
                {showRates && quotes[code] && trend && (
                  trend === "up" ? (
                    <TrendingUp className="h-3 w-3 text-status-ok" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3 w-3 text-status-down" aria-hidden="true" />
                  )
                )}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
