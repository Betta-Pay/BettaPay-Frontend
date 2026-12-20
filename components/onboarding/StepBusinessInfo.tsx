import { useState } from "react";
import { Building2, User } from "lucide-react";
import { Controller, type Control } from "react-hook-form";
import {
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import type { OnboardingData } from "@/app/onboarding/page";
import { businessInfoSchema } from "@/lib/utils/onboardingSchemas";
import {
  StepFieldError,
  StepRadioCardGroup,
  StepSectionHeader,
  type RadioCardOption,
} from "./StepFormPrimitives";

const COUNTRIES = ["Nigeria", "Ghana", "Kenya", "South Africa", "United States"] as const;

const BUSINESS_TYPE_OPTIONS: readonly RadioCardOption<OnboardingData["businessType"]>[] = [
  {
    value: "individual",
    label: "Individual",
    description: "Sole proprietor or independent creator",
    icon: <User className="h-4 w-4" />,
  },
  {
    value: "business",
    label: "Business",
    description: "Registered company or organization",
    icon: <Building2 className="h-4 w-4" />,
  },
] as const;

type Props = {
  data: OnboardingData;
  errors: Record<string, string>;
  onChange: (data: Partial<OnboardingData>) => void;
  control: Control<OnboardingData>;
  /** Called when a text field loses focus so the page can trim it. */
  onFieldBlur?: (field: keyof OnboardingData) => void;
};

export function StepBusinessInfo({ data, errors, onChange, control, onFieldBlur }: Props) {
  const [inlineBusinessNameError, setInlineBusinessNameError] = useState("");
  const businessNameError = errors.businessName || inlineBusinessNameError;

  const validateBusinessName = (value: string) => {
    const result = businessInfoSchema.shape.businessName.safeParse(value);
    setInlineBusinessNameError(
      result.success ? "" : (result.error.issues[0]?.message ?? "Enter a valid business name."),
    );
  };

  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Business information"
        description="This appears on payment records and receipts."
      />

      <div className="space-y-2">
        <Label htmlFor="businessName" error={!!businessNameError}>
          Business name
        </Label>
        <Input
          id="businessName"
          autoFocus
          placeholder="e.g. Acme Payments Ltd"
          value={data.businessName}
          onChange={(event) => {
            const next = event.target.value;
            if (inlineBusinessNameError) {
              validateBusinessName(next);
            }
            onChange({ businessName: next });
          }}
          onBlur={() => {
            onFieldBlur?.("businessName");
            validateBusinessName(data.businessName);
          }}
          aria-invalid={!!businessNameError}
          aria-describedby={businessNameError ? "businessName-error" : "businessName-hint"}
        />
        {businessNameError ? (
          <StepFieldError id="businessName-error" message={businessNameError} />
        ) : (
          <p id="businessName-hint" className="text-xs text-muted-foreground">
            Use your legal or trading name shown to customers on checkout pages.
          </p>
        )}
      </div>

      <fieldset className="space-y-2.5">
        <legend id="business-type-legend" className="text-sm font-medium text-foreground">
          Business type
        </legend>
        <StepRadioCardGroup
          ariaLabelledBy="business-type-legend"
          value={data.businessType}
          options={BUSINESS_TYPE_OPTIONS}
          onChange={(businessType) => onChange({ businessType })}
          columnsClassName="grid-cols-1 sm:grid-cols-2"
        />
        <StepFieldError id="businessType-error" message={errors.businessType} />
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="country" error={!!errors.country}>
          Country
        </Label>
        {/* The Select is a controlled custom component, so it needs the
            Controller wrapper to be part of the form: `field` binds the value
            to React Hook Form (the wizard's single source of truth and what
            `trigger("country")` validates), while `onChange` still routes
            through the page so the value is persisted. */}
        <Controller
          control={control}
          name="country"
          render={({ field }) => (
            <Select
              value={field.value || null}
              onValueChange={(value) => {
                field.onChange(value);
                onChange({ country: (value as string | null) ?? "" });
              }}
            >
              <SelectTrigger
                id="country"
                className="w-full"
                aria-invalid={!!errors.country}
                aria-describedby={errors.country ? "country-error" : undefined}
              >
                <SelectValue placeholder="Select your country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRIES.map((country) => (
                  <SelectItem key={country} value={country}>
                    {country}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        <StepFieldError id="country-error" message={errors.country} />
      </div>
    </section>
  );
}
