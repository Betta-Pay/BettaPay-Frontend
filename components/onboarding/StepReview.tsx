import { AlertTriangle, Loader2, RefreshCcw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Badge, Button } from "@/components/ui";
import type { OnboardingData } from "@/app/onboarding/page";
import { accountNumberSchema } from "@/lib/utils/onboardingSchemas";
import { cn } from "@/lib/utils";
import { StepSectionHeader } from "./StepFormPrimitives";

type Props = {
  data: OnboardingData;
  onEdit: (step: number) => void;
  isValidating: boolean;
  validationError: string | null;
  driftedFields: string[];
  onRetry: () => void;
};

const rows = (data: OnboardingData) => [
  {
    key: "business",
    label: "Business info",
    value: `${data.businessName || "Not provided"} · ${data.businessType} · ${data.country}`,
    step: 0,
  },
  {
    key: "currency",
    label: "Currency",
    value: `${data.settlementCurrency} · Auto-convert ${data.autoConvert ? "on" : "off"}`,
    step: 1,
  },
  {
    key: "settlement",
    label: "Settlement",
    value: `${data.preferredAnchor}${data.accountNumber ? ` · ${data.bankName ? `${data.bankName}: ` : ""}${data.accountNumber}` : ""} · Auto-settle ${data.autoSettle ? "on" : "off"}`,
    step: 2,
    invalid: Boolean(data.accountNumber && !accountNumberSchema.safeParse(data.accountNumber).success),
  },
  {
    key: "webhook",
    label: "Webhook",
    value: data.webhookUrl || "Not configured",
    step: 3,
  },
  {
    key: "verification",
    label: "Verification",
    value: "Manage your business verification documents",
    step: 4,
  },
] as const;

export function StepReview({
  data,
  onEdit,
  isValidating,
  validationError,
  driftedFields,
  onRetry,
}: Props) {
  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Review your setup"
        description="Confirm these details before saving them to your merchant account."
      />

      {isValidating && (
        <Alert variant="info" role="status" aria-live="polite">
          <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <AlertTitle>Verifying configuration</AlertTitle>
          <AlertDescription>
            Checking your preferences against live backend configuration...
          </AlertDescription>
        </Alert>
      )}

      {validationError && driftedFields.length === 0 && (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Verification failed</AlertTitle>
          <AlertDescription className="space-y-3">
            <p>{validationError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="h-8 border-status-down-border bg-card text-status-down hover:bg-status-down-bg"
            >
              <RefreshCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Retry verification
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {driftedFields.length > 0 && (
        <Alert variant="warning">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Configuration drift detected</AlertTitle>
          <AlertDescription>
            Some of your selections are no longer supported on the backend. Please edit the
            highlighted steps before continuing.
          </AlertDescription>
        </Alert>
      )}

      <dl className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        {rows(data).map((row) => {
          const { key, label, value, step } = row;
          const isInvalid = "invalid" in row && Boolean(row.invalid);
          const isDrifted = driftedFields.includes(
            key === "currency" ? "currency" : key === "settlement" ? "anchor" : "",
          );
          const needsAttention = isDrifted || isInvalid;

          return (
            <div
              key={label}
              className={cn(
                "flex items-center justify-between gap-4 p-4 transition-colors duration-150",
                isInvalid
                  ? "border-l-4 border-l-status-down"
                  : isDrifted
                    ? "border-l-4 border-l-status-warn"
                    : "hover:bg-muted/40",
              )}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <dt className="text-sm font-medium text-foreground">{label}</dt>
                  {isDrifted && <Badge variant="warning">Outdated / Drifted</Badge>}
                  {isInvalid && <Badge variant="destructive">Invalid Format</Badge>}
                </div>
                <dd className="mt-0.5 break-words text-sm text-muted-foreground">{value}</dd>
                {isDrifted && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-status-warn">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>This preference is no longer supported by the current backend config.</span>
                  </p>
                )}
                {isInvalid && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-status-down">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Invalid bank account format. Enter a 10-digit account number or valid IBAN.
                    </span>
                  </p>
                )}
              </div>
              <Button
                type="button"
                variant={needsAttention ? "outline" : "ghost"}
                size="sm"
                onClick={() => onEdit(step)}
                aria-label={`Edit ${label.toLowerCase()}`}
                className={cn(
                  "shrink-0",
                  isInvalid &&
                    "border-status-down-border text-status-down hover:bg-status-down-bg hover:text-status-down",
                  !isInvalid &&
                    isDrifted &&
                    "border-status-warn-border text-status-warn hover:bg-status-warn-bg hover:text-status-warn",
                )}
              >
                {needsAttention ? "Fix Selection" : "Edit"}
              </Button>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
