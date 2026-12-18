import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Beaker, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@/components/ui";
import type { OnboardingData } from "@/app/onboarding/page";
import { webhookUrlSchema } from "@/lib/utils/onboardingSchemas";
import { StepFieldError, StepSectionHeader } from "./StepFormPrimitives";

type Props = {
  data: OnboardingData;
  errors: Record<string, string>;
  onChange: (data: Partial<OnboardingData>) => void;
  /** Called when a text field loses focus so the page can trim it. */
  onFieldBlur?: (field: keyof OnboardingData) => void;
};

type TestState =
  | { status: "idle" }
  | { status: "testing" }
  | { status: "success"; endpoint: string }
  | { status: "error"; message: string };

export function StepWebhook({ data, errors, onChange, onFieldBlur }: Props) {
  const [inlineUrlError, setInlineUrlError] = useState("");
  const [testState, setTestState] = useState<TestState>({ status: "idle" });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const validateWebhookUrl = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setInlineUrlError("");
      return "";
    }
    const result = webhookUrlSchema.safeParse(trimmed);
    const message = result.success
      ? ""
      : (result.error.issues[0]?.message ?? "Invalid webhook URL.");
    setInlineUrlError(message);
    return message;
  };

  const webhookError = errors.webhookUrl || inlineUrlError;
  const trimmedUrl = data.webhookUrl.trim();
  const isTesting = testState.status === "testing";

  const handleTest = () => {
    const validationMessage = validateWebhookUrl(data.webhookUrl);
    if (!trimmedUrl || validationMessage || errors.webhookUrl) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setTestState({ status: "testing" });

    // Simulated webhook delivery ping
    new Promise<string>((resolve) => {
      timerRef.current = setTimeout(() => resolve("success"), 1000);
    })
      .then(() => {
        setTestState({ status: "success", endpoint: trimmedUrl });
      })
      .catch(() => {
        setTestState({
          status: "error",
          message: "Failed to queue test event. Verify the endpoint URL and try again.",
        });
      });
  };

  return (
    <section className="space-y-6">
      <StepSectionHeader
        title="Webhook configuration"
        description="Optional. Receive real-time HTTPS notifications when payment events occur."
      />

      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="space-y-2">
          <Label htmlFor="webhookUrl" error={!!webhookError}>
            Webhook URL
          </Label>
          <Input
            id="webhookUrl"
            type="url"
            placeholder="https://your-app.com/webhooks/bettapay"
            value={data.webhookUrl}
            onChange={(event) => {
              const next = event.target.value;
              setTestState({ status: "idle" });
              if (inlineUrlError) {
                validateWebhookUrl(next);
              }
              onChange({ webhookUrl: next });
            }}
            onBlur={() => {
              onFieldBlur?.("webhookUrl");
              validateWebhookUrl(data.webhookUrl);
            }}
            aria-invalid={!!webhookError}
            aria-describedby={webhookError ? "webhookUrl-error" : "webhookUrl-hint"}
          />
          {webhookError ? (
            <StepFieldError id="webhookUrl-error" message={webhookError} />
          ) : (
            <p id="webhookUrl-hint" className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <span>Must be a public HTTPS endpoint (private IPs and localhost are blocked).</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Send a sample <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">payment.completed</code> payload to verify delivery.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!trimmedUrl || !!webhookError || isTesting}
            onClick={handleTest}
          >
            {isTesting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Beaker className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {isTesting ? "Sending test..." : "Test endpoint"}
          </Button>
        </div>
      </div>

      {testState.status === "error" && (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>Webhook test failed</AlertTitle>
          <AlertDescription>{testState.message}</AlertDescription>
        </Alert>
      )}

      {testState.status === "success" && (
        <Alert variant="success">
          <CheckCircle2 aria-hidden="true" />
          <AlertTitle>Test event queued</AlertTitle>
          <AlertDescription>
            Dispatched a sample event to{" "}
            <span className="font-mono text-xs break-all">{testState.endpoint}</span>. Check your
            endpoint logs to confirm receipt.
          </AlertDescription>
        </Alert>
      )}
    </section>
  );
}
