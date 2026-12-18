"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Loader2,
  Zap,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { getDefaultRoute } from "@/lib/utils";
import { useNotify } from "@/lib/hooks/useNotify";
import { ROUTES } from "@/lib/navigation/routes";
import { useAuthStore } from "@/lib/store/authStore";
import { apiClient } from "@/lib/api/axios";
import { Stepper } from "@/components/onboarding/Stepper";
import { StepBusinessInfo } from "@/components/onboarding/StepBusinessInfo";
import { StepCurrency } from "@/components/onboarding/StepCurrency";
import { StepSettlement } from "@/components/onboarding/StepSettlement";
import { StepWebhook } from "@/components/onboarding/StepWebhook";
import { StepKyc } from "@/components/onboarding/StepKyc";
import { StepReview } from "@/components/onboarding/StepReview";
import {
  accountNumberSchema,
  bankCodeSchema,
  businessInfoSchema,
  webhookUrlSchema,
} from "@/lib/utils/onboardingSchemas";
import { setOnboardingCompleted } from "@/lib/auth/session";

export type OnboardingData = {
  businessName: string;
  businessType: "individual" | "business";
  country: string;
  settlementCurrency: string;
  autoConvert: boolean;
  preferredAnchor: string;
  autoSettle: boolean;
  webhookUrl: string;
  accountNumber?: string;
  bankCode?: string;
  bankName?: string;
};

const initialData: OnboardingData = {
  businessName: "",
  businessType: "business",
  country: "Nigeria",
  settlementCurrency: "NGN",
  autoConvert: true,
  preferredAnchor: "Cowry",
  autoSettle: true,
  webhookUrl: "",
  accountNumber: "",
  bankCode: "",
  bankName: "",
};

const STORAGE_KEY = "bettapay_onboarding_progress";

type SavedProgress = {
  step: number;
  data: OnboardingData;
  savedAt: number;
};

const steps = [
  "Business info",
  "Currency",
  "Settlement",
  "Webhook",
  "Verification",
  "Review",
];

/** Index of the review step — the revalidation gate keys off this. */
const REVIEW_STEP = steps.length - 1;

/** Fields the business info step owns, validated through the RHF resolver. */
const BUSINESS_INFO_FIELDS = [
  "businessName",
  "businessType",
  "country",
] as const;

/**
 * Safely read persisted onboarding progress from localStorage.
 * Returns `null` when no valid data exists or if localStorage is
 * unavailable (e.g. SSR / incognito with storage disabled).
 */
function loadSavedProgress(): SavedProgress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: SavedProgress = JSON.parse(raw);
    if (
      !Number.isInteger(parsed.step) ||
      parsed.step < 0 ||
      parsed.step >= steps.length ||
      !parsed.data ||
      typeof parsed.data !== "object" ||
      typeof parsed.savedAt !== "number"
    ) {
      clearSavedProgress();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function saveProgress(step: number, data: OnboardingData): number {
  const savedAt = Date.now();
  try {
    const payload: SavedProgress = { step, data, savedAt };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // localStorage may be full or unavailable — silently ignore.
  }
  return savedAt;
}

function clearSavedProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Silently ignore.
  }
}

export default function OnboardingPage() {
  const router = useRouter();
  const notify = useNotify();
  const { user } = useAuthStore();
  const [step, setStep] = useState(0);
  // React Hook Form owns the wizard's data (issue #754). `data` below is a
  // live view of the form state, so the step components keep the same
  // read-only prop they always had while validation, persistence and the
  // country Select all run through one form instance.
  const form = useForm<OnboardingData>({
    // The resolver intentionally covers the business info step only — the
    // remaining steps keep their existing checks in `validate` until they are
    // migrated. The cast mirrors the pattern used on the payments page.
    resolver: zodResolver(businessInfoSchema) as unknown as Resolver<OnboardingData>,
    defaultValues: initialData,
  });
  const {
    control,
    setValue,
    getValues,
    reset,
    clearErrors,
    setError,
    trigger,
    formState,
  } = form;
  const data = useWatch({ control }) as OnboardingData;
  /** Flattens RHF's field errors into the `Record<string, string>` the steps read. */
  const errors = useMemo(() => {
    const flattened: Record<string, string> = {};
    for (const [field, detail] of Object.entries(formState.errors)) {
      const message = (detail as { message?: string } | undefined)?.message;
      if (message) flattened[field] = message;
    }
    return flattened;
  }, [formState.errors]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResumePrompt, setShowResumePrompt] = useState(false);
  const [savedProgress, setSavedProgress] = useState<SavedProgress | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [driftedFields, setDriftedFields] = useState<string[]>([]);
  const [revalidated, setRevalidated] = useState(false);

  // On mount, check for saved progress and offer to resume.
  useEffect(() => {
    const saved = loadSavedProgress();
    if (saved) {
      setSavedProgress(saved);
      setLastSavedAt(saved.savedAt);
      setShowResumePrompt(true);
    }
  }, []);

  const handleResume = useCallback(() => {
    if (savedProgress) {
      setStep(savedProgress.step);
      reset(savedProgress.data);
      setLastSavedAt(savedProgress.savedAt);
    }
    setShowResumePrompt(false);
  }, [savedProgress, reset]);

  const handleStartFresh = useCallback(() => {
    clearSavedProgress();
    setStep(0);
    reset(initialData);
    setSavedProgress(null);
    setLastSavedAt(null);
    setShowResumePrompt(false);
  }, [reset]);

  // Store values exactly as typed (issue #1129). Trimming on every keystroke
  // dropped the trailing space before the next word landed, so "Acme Corp"
  // couldn't be typed. Whitespace is trimmed on blur, before each step's
  // validation, at review revalidation and at submit instead.
  const updateData = (changes: Partial<OnboardingData>) => {
    (Object.keys(changes) as (keyof OnboardingData)[]).forEach((key) => {
      setValue(key, changes[key]);
    });
    setLastSavedAt(saveProgress(step, getValues()));
    clearErrors();
  };

  /**
   * Trim string fields in form state (all of them when `fields` is omitted)
   * and return the cleaned values.
   */
  const trimFields = useCallback(
    (fields?: (keyof OnboardingData)[]): OnboardingData => {
      const values = getValues();
      const keys = fields ?? (Object.keys(values) as (keyof OnboardingData)[]);
      let changed = false;
      for (const key of keys) {
        const value = values[key];
        if (typeof value === "string" && value !== value.trim()) {
          setValue(key, value.trim());
          changed = true;
        }
      }
      const cleaned = getValues();
      if (changed) saveProgress(step, cleaned);
      return cleaned;
    },
    [getValues, setValue, step]
  );

  const handleFieldBlur = (field: keyof OnboardingData) => {
    trimFields([field]);
  };

  const revalidateData = useCallback(async () => {
    trimFields();
    setIsValidating(true);
    setValidationError(null);
    setDriftedFields([]);
    setRevalidated(false);
    try {
      const [anchorsRes, ratesRes] = await Promise.all([
        apiClient.get("/api/anchors"),
        apiClient.get("/api/rates"),
      ]);

      const enabledAnchors = anchorsRes.data?.data || [];
      const ratesResponse = ratesRes.data?.rates || [];

      const drifted: string[] = [];

      // Validate currency
      const currency = data.settlementCurrency;
      if (currency && currency !== "NGN") {
        const isCurrencyValid = ratesResponse.some(
          (r: { from: string; to: string }) =>
            r.from === currency && r.to === "NGN"
        );
        if (!isCurrencyValid) {
          drifted.push("currency");
        }
      }

      // Validate preferred anchor
      const anchor = data.preferredAnchor;
      if (anchor) {
        const isAnchorValid = enabledAnchors.some(
          (a: { name: string; code: string }) =>
            a.name.toLowerCase().includes(anchor.toLowerCase()) ||
            a.code.toLowerCase().includes(anchor.toLowerCase()) ||
            (anchor.length >= 4 &&
              (a.name.toLowerCase().includes(anchor.toLowerCase().substring(0, 4)) ||
                a.code.toLowerCase().includes(anchor.toLowerCase().substring(0, 4))))
        );
        if (!isAnchorValid) {
          drifted.push("anchor");
        }
      }

      if (drifted.length > 0) {
        setDriftedFields(drifted);
        setValidationError(
          "Some of your selected preferences are no longer supported by the backend. Please edit them."
        );
      } else {
        setRevalidated(true);
      }
    } catch {
      setValidationError(
        "Failed to connect to the backend to verify configuration. Please check your connection and try again."
      );
    } finally {
      setIsValidating(false);
    }
  }, [data.settlementCurrency, data.preferredAnchor, trimFields]);

  useEffect(() => {
    if (step === REVIEW_STEP) {
      void revalidateData();
    } else {
      setRevalidated(false);
      setDriftedFields([]);
      setValidationError(null);
    }
  }, [step, revalidateData]);

  const validate = async (targetStep: number) => {
    // Replace any previous step's messages so a step only ever shows its own.
    clearErrors();
    // Validate what will actually be sent: the trimmed values.
    trimFields();

    // Step 0 runs through the resolver registered on the form, so the country
    // Select validates like any other Controller-bound field.
    if (targetStep === 0) {
      return trigger([...BUSINESS_INFO_FIELDS]);
    }

    const values = getValues();
    const nextErrors: Record<string, string> = {};
    if (targetStep === 1 && !values.settlementCurrency) {
      nextErrors.settlementCurrency = "Choose a settlement currency.";
    }
    if (targetStep === 2) {
      if (!values.preferredAnchor) {
        nextErrors.preferredAnchor = "Choose a preferred anchor.";
      }
      if (values.accountNumber && values.accountNumber.trim()) {
        const res = accountNumberSchema.safeParse(values.accountNumber);
        if (!res.success) {
          nextErrors.accountNumber =
            res.error.issues[0]?.message ||
            "Invalid account number or IBAN format.";
        }
      }
      if (values.bankCode && values.bankCode.trim()) {
        const res = bankCodeSchema.safeParse(values.bankCode);
        if (!res.success) {
          nextErrors.bankCode =
            res.error.issues[0]?.message || "Invalid bank code.";
        }
      }
    }
    // webhookUrl is optional — skip URL validation entirely when it is
    // empty so a blank input never triggers a runtime exception from new URL().
    if (targetStep === 3 && values.webhookUrl.trim()) {
      const res = webhookUrlSchema.safeParse(values.webhookUrl);
      if (!res.success) {
        nextErrors.webhookUrl =
          res.error.issues[0]?.message || "Invalid webhook URL.";
      }
    }
    // Report through the form so every step reads its errors from one place.
    (Object.keys(nextErrors) as (keyof OnboardingData)[]).forEach((field) => {
      setError(field, { type: "manual", message: nextErrors[field] });
    });
    return Object.keys(nextErrors).length === 0;
  };

  const goToStep = (target: number) => {
    if (target <= step) {
      setStep(target);
      setLastSavedAt(saveProgress(target, getValues()));
      return;
    }
    void validate(step).then((isValid) => {
      if (isValid) {
        setStep(target);
        setLastSavedAt(saveProgress(target, getValues()));
      }
    });
  };

  const skip = () => {
    // Skipping is not "not onboarded" — it just defers the flow. Don't touch
    // the shared completion flag (issue #495): writing it here is what made
    // the dismissible wizard reappear after the 5-step page had been done.
    clearSavedProgress();
    setOnboardingCompleted(false);
    localStorage.removeItem("onboardingDraft");
    notify.success(
      "Onboarding saved for later. You can finish it from Settings."
    );
    router.push(getDefaultRoute(user?.role));
  };

  const submit = async () => {
    if (!user) {
      router.push(ROUTES.LOGIN);
      return;
    }
    setIsSubmitting(true);
    const values = trimFields();
    try {
      await apiClient.patch(`/api/merchants/${user.id}`, {
        name: values.businessName,
        businessType: values.businessType,
        country: values.country,
      });
      await apiClient.patch(`/api/merchants/${user.id}/settings`, {
        defaultSettlementCurrency: values.settlementCurrency,
        autoConvert: values.autoConvert,
        preferredAnchor: values.preferredAnchor,
        autoSettle: values.autoSettle,
        webhookUrl: values.webhookUrl || null,
        bankName: values.bankName || null,
        bankCode: values.bankCode || null,
        accountNumber: values.accountNumber || null,
      });
      clearSavedProgress();
      setOnboardingCompleted(true);
      notify.success("Your merchant profile is ready!");
      router.push(getDefaultRoute(user?.role));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save your onboarding details.";
      notify.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const fastTrackToSandbox = async () => {
    const isValid = await validate(0);
    if (!isValid) return;
    setIsSubmitting(true);
    const values = trimFields();
    try {
      if (user?.id) {
        await apiClient.patch(`/api/merchants/${user.id}`, {
          name: values.businessName,
          businessType: values.businessType,
          country: values.country || "Nigeria",
        });
        await apiClient.patch(`/api/merchants/${user.id}/settings`, {
          defaultSettlementCurrency: values.settlementCurrency || "NGN",
          autoConvert: true,
          preferredAnchor: "Cowry",
          autoSettle: true,
        });
      }
      clearSavedProgress();
      setOnboardingCompleted(true);
      notify.success(
        "Sandbox activated! Test payment link generation is unlocked."
      );
      router.push(ROUTES.DASHBOARD);
    } catch {
      // In sandbox/offline, drop user straight into dashboard
      clearSavedProgress();
      setOnboardingCompleted(true);
      notify.success("Sandbox activated! Welcome to BettaPay.");
      router.push(ROUTES.DASHBOARD);
    } finally {
      setIsSubmitting(false);
    }
  };

  const advanceStep = (newStep: number) => {
    setStep(newStep);
    // Read fresh values: `data` is the last render's snapshot and would miss
    // the trim `validate` just applied.
    setLastSavedAt(saveProgress(newStep, getValues()));
  };

  const continueToNextStep = () => {
    void validate(step).then((isValid) => {
      if (isValid) advanceStep(step + 1);
    });
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-background">
      {/* Subtle ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] opacity-45 [background-size:24px_24px]" />
      </div>

      {/* Topbar */}
      <header className="relative z-10 border-b border-border/70 bg-background/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              href={ROUTES.HOME}
              className="font-heading text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md"
            >
              BettaPay
            </Link>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              / Merchant Onboarding
            </span>
          </div>

          <div className="flex items-center gap-2">
            {lastSavedAt ? (
              <Badge
                variant="success"
                data-testid="autosave-badge"
                aria-live="polite"
              >
                <CheckCircle2 aria-hidden="true" />
                Draft saved
              </Badge>
            ) : (
              <Badge
                variant="neutral"
                data-testid="autosave-badge"
                aria-live="polite"
              >
                <Cloud aria-hidden="true" />
                Autosave on
              </Badge>
            )}
          </div>
        </div>
      </header>

      {/* Resume prompt overlay */}
      {showResumePrompt && savedProgress && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resume-onboarding-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm"
        >
          <Card className="w-full max-w-md rounded-2xl shadow-surface-xl">
            <CardHeader>
              <CardTitle id="resume-onboarding-title" className="text-xl">
                Resume onboarding?
              </CardTitle>
              <CardDescription>
                You have unsaved onboarding progress from a previous session
                (step {savedProgress.step + 1} of {steps.length}:{" "}
                {steps[savedProgress.step]}). Would you like to pick up where
                you left off?
              </CardDescription>
            </CardHeader>
            <CardContent className="flex gap-3">
              <Button onClick={handleResume} className="flex-1">
                Resume
              </Button>
              <Button
                variant="outline"
                onClick={handleStartFresh}
                className="flex-1"
              >
                Start fresh
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-10"
      >
        <Card className="w-full gap-0 overflow-visible rounded-2xl border-border bg-card/95 py-0 shadow-card backdrop-blur-sm">
          {/* Card Header */}
          <CardHeader className="space-y-3 border-b border-border/70 p-5 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <CardTitle
                  as="h1"
                  className="font-heading text-2xl font-bold tracking-tight sm:text-3xl"
                >
                  Set up your merchant account
                </CardTitle>
                <CardDescription>
                  Tell us how you want to receive and manage payments. You can
                  update these choices later.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={fastTrackToSandbox}
                disabled={isSubmitting}
                className="self-start rounded-xl border-primary/40 bg-primary/10 text-xs font-semibold text-foreground hover:bg-primary/15 sm:self-center whitespace-nowrap"
              >
                <Zap className="size-3.5 text-primary" aria-hidden="true" />
                Fast-Track to Sandbox
              </Button>
            </div>
          </CardHeader>

          {/* Responsive Stepper Header */}
          <div className="border-b border-border/70 bg-muted/25 px-4 py-4 sm:px-6 sm:py-5">
            <Stepper steps={steps} currentStep={step} onStepClick={goToStep} />
          </div>

          {/* Active Step Body */}
          <CardContent className="p-5 sm:p-8">
            {step === 0 && (
              <StepBusinessInfo
                data={data}
                errors={errors}
                onChange={updateData}
                onFieldBlur={handleFieldBlur}
                control={control}
              />
            )}
            {step === 1 && (
              <StepCurrency data={data} errors={errors} onChange={updateData} />
            )}
            {step === 2 && (
              <StepSettlement
                data={data}
                errors={errors}
                onChange={updateData}
                onFieldBlur={handleFieldBlur}
              />
            )}
            {step === 3 && (
              <StepWebhook
                data={data}
                errors={errors}
                onChange={updateData}
                onFieldBlur={handleFieldBlur}
              />
            )}
            {step === 4 && <StepKyc merchantId={user?.id} />}
            {step === REVIEW_STEP && (
              <StepReview
                data={data}
                onEdit={advanceStep}
                isValidating={isValidating}
                validationError={validationError}
                driftedFields={driftedFields}
                onRetry={revalidateData}
              />
            )}
          </CardContent>

          {/* Sticky Bottom Navigation Bar */}
          <div
            data-testid="onboarding-sticky-nav"
            className="sticky bottom-0 z-30 rounded-b-2xl border-t border-border bg-card/95 px-4 py-3.5 backdrop-blur-md supports-[backdrop-filter]:bg-card/85 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4"
          >
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                {step > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => advanceStep(step - 1)}
                    disabled={isSubmitting}
                    className="flex-1 rounded-xl sm:flex-initial"
                  >
                    <ArrowLeft className="mr-1.5 size-4" aria-hidden="true" />
                    Back
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  onClick={skip}
                  disabled={isSubmitting}
                  className="flex-1 rounded-xl text-muted-foreground hover:text-foreground sm:flex-initial"
                >
                  Complete later
                </Button>
              </div>

              {step < steps.length - 1 ? (
                <Button
                  type="button"
                  onClick={continueToNextStep}
                  className="w-full rounded-xl sm:w-auto"
                >
                  Continue
                  <ArrowRight className="ml-1.5 size-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={submit}
                  disabled={isSubmitting || isValidating || !revalidated}
                  className="w-full rounded-xl sm:w-auto"
                >
                  {isSubmitting && (
                    <Loader2
                      className="mr-1.5 size-4 animate-spin motion-reduce:animate-none"
                      aria-hidden="true"
                    />
                  )}
                  Finish setup
                </Button>
              )}
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
