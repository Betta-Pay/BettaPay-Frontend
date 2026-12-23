"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Badge, Button, Progress } from "@/components/ui";
import { useWalletStore } from "@/lib/store/walletStore";
import { useOnboardingStatus } from "@/lib/hooks/useOnboardingStatus";
import { useAppTranslation } from "@/lib/i18n/useAppTranslation";
import {
  Wallet,
  Link2,
  Building2,
  Beaker,
  ArrowRight,
  X,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import { setOnboardingCompleted } from "@/lib/auth/session";

interface Step {
  key: string;
  icon: LucideIcon;
  cta: {
    href?: string;
    onClick?: () => void;
  };
}

const STEPS: Step[] = [
  {
    key: "connectWallet",
    icon: Wallet,
    cta: {},
  },
  {
    key: "createPaymentLink",
    icon: Link2,
    cta: {
      href: "/payments",
    },
  },
  {
    key: "setupBankAccount",
    icon: Building2,
    cta: {
      href: "/settlement",
    },
  },
  {
    key: "testPayment",
    icon: Beaker,
    cta: {
      href: "/developers",
    },
  },
];

export const OnboardingWizard = () => {
  const { t } = useAppTranslation();
  const [currentStep, setCurrentStep] = useState(0);
  // Separate selectors: one returning a fresh object re-renders forever in zustand v5.
  const isConnected = useWalletStore((s) => s.isConnected);
  const setWalletModalOpen = useWalletStore((s) => s.setWalletModalOpen);
  const { isOnboarded, hydrated, markComplete } = useOnboardingStatus();

  const visible = hydrated && !isOnboarded;
  const isLastStep = currentStep === STEPS.length - 1;
  const progressPercent = ((currentStep + 1) / STEPS.length) * 100;

  const dismiss = useCallback(() => {
    setOnboardingCompleted(true);
    markComplete();
    localStorage.removeItem("bettapay_wizard_step");
  }, [markComplete]);

  const setAndSaveStep = useCallback((step: number) => {
    setCurrentStep(step);
    localStorage.setItem("bettapay_wizard_step", step.toString());
  }, []);

  const handleNext = useCallback(() => {
    if (currentStep < STEPS.length - 1) {
      setAndSaveStep(currentStep + 1);
    } else {
      dismiss();
    }
  }, [currentStep, dismiss, setAndSaveStep]);

  const handleStepCta = useCallback(
    (step: Step) => {
      if (currentStep === 0) {
        setWalletModalOpen(true);
      }
      step.cta.onClick?.();
      if (currentStep < STEPS.length - 1) {
        setAndSaveStep(currentStep + 1);
      } else {
        dismiss();
      }
    },
    [currentStep, dismiss, setWalletModalOpen, setAndSaveStep],
  );

  useEffect(() => {
    const saved = localStorage.getItem("bettapay_wizard_step");
    if (saved) {
      const step = parseInt(saved, 10);
      if (!isNaN(step) && step >= 0 && step < STEPS.length) {
        setCurrentStep(step);
      }
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setCurrentStep(0);
      localStorage.removeItem("bettapay_wizard_step");
    }
  }, [visible]);

  if (!visible) return null;

  const StepIcon = STEPS[currentStep].icon;
  const activeStep = STEPS[currentStep];
  const progressLabel = t("onboarding.stepProgress", {
    current: currentStep + 1,
    total: STEPS.length,
  });

  return (
    <section
      aria-label={t("onboarding.gettingStarted")}
      className="relative overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-card transition-[box-shadow,border-color] duration-200 motion-reduce:transition-none"
    >
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-primary via-primary-hover to-primary/50"
      />

      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 p-1.5 shadow-xs">
              <Image
                src="/logo.png"
                alt="BettaPay Logo"
                width={20}
                height={20}
                className="h-full w-full object-contain"
              />
            </div>
            <span className="truncate font-heading text-sm font-semibold tracking-tight text-foreground">
              {t("onboarding.gettingStarted")}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="outline" className="font-mono text-[11px] tabular-nums">
              {progressLabel}
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={dismiss}
              aria-label={t("onboarding.dismissAriaLabel")}
              className="rounded-lg text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <Progress
          value={progressPercent}
          size="sm"
          label={progressLabel}
          className="mb-5"
        />

        <div className="flex items-start gap-4">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/10 text-foreground"
          >
            <StepIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="mb-1 font-heading text-base font-semibold tracking-tight text-foreground">
              {t(`onboarding.steps.${activeStep.key}.title` as never)}
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
              {t(`onboarding.steps.${activeStep.key}.description` as never)}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {activeStep.cta.href ? (
                <Link
                  href={activeStep.cta.href}
                  onClick={handleNext}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground shadow-button transition-all duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px"
                >
                  <span>{t(`onboarding.steps.${activeStep.key}.cta` as never)}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  className="shadow-button"
                  onClick={() => handleStepCta(activeStep)}
                >
                  {isConnected
                    ? t("onboarding.connected")
                    : t(`onboarding.steps.${activeStep.key}.cta` as never)}
                  {!isConnected && <ArrowRight className="ml-1.5 h-3.5 w-3.5" aria-hidden="true" />}
                </Button>
              )}
              {!isLastStep && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleNext}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {t("onboarding.skip")}
                  <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-muted/50 px-5 py-3 sm:px-6">
        <div className="flex items-center gap-1.5" role="group" aria-label={t("onboarding.gettingStarted")}>
          {STEPS.map((step, i) => {
            const isCurrent = i === currentStep;
            const isCompleted = i < currentStep;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => setAndSaveStep(i)}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={t("onboarding.goToStep", { number: i + 1 })}
                className="flex h-6 items-center px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted rounded-full"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "block h-2 rounded-full transition-all duration-300 motion-reduce:transition-none",
                    isCurrent
                      ? "w-6 bg-primary"
                      : isCompleted
                        ? "w-2 bg-primary/45 hover:bg-primary/70"
                        : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/50",
                  )}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={dismiss}
          className="rounded text-xs font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-muted"
        >
          {t("onboarding.skipAll")}
        </button>
      </div>
    </section>
  );
};
