import React from "react";
import { Badge, Toggle } from "@/components/ui";
import type { OnboardingData } from "@/app/onboarding/page";
import { useRates } from "@/lib/api/hooks";
import { MULTI_CURRENCY_ASSETS, SUPPORTED_SETTLEMENT_CURRENCIES } from "@/lib/utils/constants";
import { useEnabledAssets } from "@/lib/assets/hooks";
import {
  AssetGridSkeleton,
  AssetLoadError,
  UnsupportedAssetBanner,
} from "@/components/assets/AssetPickerStates";
import {
  StepFieldError,
  StepRadioCardGroup,
  StepSectionHeader,
  StepToggleCard,
  type RadioCardOption,
} from "./StepFormPrimitives";

/**
 * Fiat payout rails. These are not Stellar assets, so the supported-assets
 * endpoint does not manage them; every on-chain option comes from the endpoint.
 */
const FIAT_SETTLEMENT_CURRENCIES = SUPPORTED_SETTLEMENT_CURRENCIES.filter(
  (code) => !(code in MULTI_CURRENCY_ASSETS),
);

type Props = {
  data: OnboardingData;
  errors: Record<string, string>;
  onChange: (data: Partial<OnboardingData>) => void;
};

export function StepCurrency({ data, errors, onChange }: Props) {
  const { data: rates, isLoading: ratesLoading, primaryRate } = useRates();
  const assets = useEnabledAssets();

  const options: string[] = [
    ...FIAT_SETTLEMENT_CURRENCIES,
    ...(assets.data ?? []).map((asset) => asset.code),
  ];
  const selected = data.settlementCurrency;
  const selectedIsUnsupported =
    !!assets.data && !!selected && !options.includes(selected);

  const getRateText = (currency: string) => {
    if (currency === "NGN") return null;

    // For USDC, look up USDC/NGN (standard primary rate)
    if (currency === "USDC") {
      const usdcNgn = primaryRate || rates?.find((r) => r.from === "USDC" && r.to === "NGN")?.rate;
      if (usdcNgn) return `₦${Number(usdcNgn).toLocaleString()}`;
    }

    // For any other currency (like XLM, USD, ZAR, GHS, KES, etc.), check if there is an active pair to NGN
    const matchingRate = rates?.find((r) => r.from === currency && r.to === "NGN")?.rate;
    if (matchingRate) {
      return `₦${Number(matchingRate).toLocaleString()}`;
    }

    return null;
  };

  const currencyCards: RadioCardOption<string>[] = options.map((currency) => {
    const rateText = getRateText(currency);
    return {
      value: currency,
      label: currency,
      badge:
        currency === "NGN" ? (
          <Badge variant="default" className="h-4 px-1.5 text-[10px] font-semibold">
            Recommended
          </Badge>
        ) : undefined,
      meta: ratesLoading ? (
        <span className="inline-block animate-pulse text-[11px] font-normal text-muted-foreground">
          Fetching rate...
        </span>
      ) : rateText ? (
        <span className="text-[11px] font-normal tabular-nums text-muted-foreground">
          1 {currency} = {rateText}
        </span>
      ) : currency === "NGN" ? (
        <span className="text-[11px] font-normal text-muted-foreground">
          Local fiat rail
        </span>
      ) : undefined,
    };
  });

  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Default settlement currency"
        description="Choose the currency you want to receive by default."
      />

      {selectedIsUnsupported && (
        <UnsupportedAssetBanner
          codes={[selected]}
          onRemove={() => onChange({ settlementCurrency: FIAT_SETTLEMENT_CURRENCIES[0] })}
          removeLabel={`Switch to ${FIAT_SETTLEMENT_CURRENCIES[0]}`}
        />
      )}

      {assets.isError ? (
        <AssetLoadError onRetry={() => void assets.refetch()} />
      ) : !assets.data ? (
        <AssetGridSkeleton count={6} />
      ) : (
        <fieldset className="space-y-2.5">
          <legend id="settlement-currency-legend" className="text-sm font-medium text-foreground">
            Settlement currency
          </legend>
          <StepRadioCardGroup
            ariaLabelledBy="settlement-currency-legend"
            value={data.settlementCurrency}
            options={currencyCards}
            onChange={(settlementCurrency) => onChange({ settlementCurrency })}
            columnsClassName="grid-cols-2 sm:grid-cols-3"
            align="center"
          />
          <StepFieldError id="settlementCurrency-error" message={errors.settlementCurrency} />
        </fieldset>
      )}

      <StepToggleCard
        title="Auto-convert payments"
        description="Convert incoming USDC to your default currency automatically."
        control={
          <Toggle
            checked={data.autoConvert}
            label="Auto-convert payments"
            onClick={() => onChange({ autoConvert: !data.autoConvert })}
          />
        }
      />
    </section>
  );
}
