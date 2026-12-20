import React, { useState } from "react";
import { Landmark } from "lucide-react";
import { Input, Label, Toggle } from "@/components/ui";
import type { OnboardingData } from "@/app/onboarding/page";
import { accountNumberSchema, bankCodeSchema } from "@/lib/utils/onboardingSchemas";
import {
  StepFieldError,
  StepRadioCardGroup,
  StepSectionHeader,
  StepToggleCard,
  type RadioCardOption,
} from "./StepFormPrimitives";

type Props = {
  data: OnboardingData;
  errors: Record<string, string>;
  onChange: (data: Partial<OnboardingData>) => void;
  /** Called when a text field loses focus so the page can trim it. */
  onFieldBlur?: (field: keyof OnboardingData) => void;
};

const ANCHOR_OPTIONS: readonly RadioCardOption<string>[] = [
  {
    value: "Cowry",
    label: "Cowry",
    description: "Preferred partner",
    icon: <Landmark className="h-4 w-4" />,
  },
  {
    value: "ClickPesa",
    label: "ClickPesa",
    description: "Preferred partner",
    icon: <Landmark className="h-4 w-4" />,
  },
  {
    value: "KachinTech",
    label: "KachinTech",
    description: "Preferred partner",
    icon: <Landmark className="h-4 w-4" />,
  },
] as const;

export function StepSettlement({ data, errors, onChange, onFieldBlur }: Props) {
  const [inlineErrors, setInlineErrors] = useState<{
    bankCode?: string;
    accountNumber?: string;
  }>({});

  const validateBankCode = (value: string) => {
    const result = bankCodeSchema.safeParse(value);
    setInlineErrors((prev) => ({
      ...prev,
      bankCode: result.success ? undefined : (result.error.issues[0]?.message ?? "Invalid bank code."),
    }));
  };

  const validateAccountNumber = (value: string) => {
    const result = accountNumberSchema.safeParse(value);
    setInlineErrors((prev) => ({
      ...prev,
      accountNumber: result.success
        ? undefined
        : (result.error.issues[0]?.message ?? "Invalid account number or IBAN format."),
    }));
  };

  const bankCodeError = errors.bankCode || inlineErrors.bankCode;
  const accountNumberError = errors.accountNumber || inlineErrors.accountNumber;

  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Settlement preferences"
        description="Select an anchor and configure your bank account details for settlements."
      />

      <fieldset className="space-y-2.5">
        <legend id="preferred-anchor-legend" className="text-sm font-medium text-foreground">
          Preferred settlement partner
        </legend>
        <StepRadioCardGroup
          ariaLabelledBy="preferred-anchor-legend"
          value={data.preferredAnchor}
          options={ANCHOR_OPTIONS}
          onChange={(preferredAnchor) => onChange({ preferredAnchor })}
          columnsClassName="grid-cols-1 sm:grid-cols-3"
        />
        <StepFieldError id="preferredAnchor-error" message={errors.preferredAnchor} />
      </fieldset>

      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">
            Bank account details
          </h3>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Provide your local bank account number (10-digit NUBAN or IBAN format) to receive fiat payouts.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="bankName" error={!!errors.bankName}>
              Bank name
            </Label>
            <Input
              id="bankName"
              placeholder="e.g. GTBank, Zenith Bank"
              value={data.bankName || ""}
              onChange={(e) => onChange({ bankName: e.target.value })}
              onBlur={() => onFieldBlur?.("bankName")}
              aria-invalid={!!errors.bankName}
              aria-describedby={errors.bankName ? "bankName-error" : undefined}
            />
            <StepFieldError id="bankName-error" message={errors.bankName} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bankCode" error={!!bankCodeError}>
              Bank code / Sort code
            </Label>
            <Input
              id="bankCode"
              placeholder="e.g. 058 or GTBIGLA"
              value={data.bankCode || ""}
              className="font-mono tabular-nums"
              onChange={(e) => {
                const next = e.target.value;
                if (inlineErrors.bankCode) validateBankCode(next);
                onChange({ bankCode: next });
              }}
              onBlur={() => {
                onFieldBlur?.("bankCode");
                validateBankCode(data.bankCode || "");
              }}
              aria-invalid={!!bankCodeError}
              aria-describedby={bankCodeError ? "bankCode-error" : undefined}
            />
            <StepFieldError id="bankCode-error" message={bankCodeError} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="accountNumber" error={!!accountNumberError}>
            Account number / IBAN
          </Label>
          <Input
            id="accountNumber"
            placeholder="10-digit account number or IBAN"
            value={data.accountNumber || ""}
            className="font-mono tabular-nums"
            onChange={(e) => {
              const next = e.target.value;
              if (inlineErrors.accountNumber) validateAccountNumber(next);
              onChange({ accountNumber: next });
            }}
            onBlur={() => {
              onFieldBlur?.("accountNumber");
              validateAccountNumber(data.accountNumber || "");
            }}
            aria-invalid={!!accountNumberError}
            aria-describedby={accountNumberError ? "accountNumber-error" : undefined}
          />
          <StepFieldError id="accountNumber-error" message={accountNumberError} />
        </div>
      </div>

      <StepToggleCard
        title="Auto-settle"
        description="Settle available balances automatically when threshold is reached."
        control={
          <Toggle
            checked={data.autoSettle}
            label="Auto-settle"
            onClick={() => onChange({ autoSettle: !data.autoSettle })}
          />
        }
      />
    </section>
  );
}
