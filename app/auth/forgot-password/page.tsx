"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Mail,
  MailCheck,
  RotateCcw,
} from "lucide-react";

import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  buttonVariants,
  Input,
  Label,
} from "@/components/ui";
import { useAppTranslation } from "@/lib/i18n/useAppTranslation";
import { ROUTES } from "@/lib/navigation/routes";
import { STATUS_TONE_BADGE } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

type PageState = "form" | "confirmation";

type SubmitError = "invalidEmail" | "tooManyRequests" | "generic" | null;

export default function ForgotPasswordPage() {
  const { t } = useAppTranslation();

  const [pageState, setPageState] = useState<PageState>("form");
  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [submitError, setSubmitError] = useState<SubmitError>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const emailId = useId();
  const errorId = useId();

  const isEmailValid = (value: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitError(null);

    if (!isEmailValid(email)) {
      setSubmitError("invalidEmail");
      emailInputRef.current?.focus();
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });

      if (res.status === 429) {
        setSubmitError("tooManyRequests");
        return;
      }

      if (!res.ok) {
        setSubmitError("generic");
        return;
      }

      // Always show confirmation — never reveal whether the email exists.
      setSubmittedEmail(normalizedEmail);
      setPageState("confirmation");
    } catch {
      setSubmitError("generic");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (pageState === "confirmation") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="w-full text-center animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none"
      >
        <div
          className={cn(
            "mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border shadow-xs ring-4 ring-status-ok-bg/60",
            STATUS_TONE_BADGE.ok
          )}
        >
          <MailCheck className="size-7" aria-hidden="true" />
        </div>

        <Badge variant="success" className="mb-3">
          <CheckCircle2 aria-hidden="true" />
          Email sent
        </Badge>

        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          {t("forgotPassword.confirmation.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("forgotPassword.confirmation.description")}
        </p>

        <div className="mt-5 rounded-xl border border-border bg-muted/40 p-4 text-left text-xs leading-relaxed text-muted-foreground space-y-1.5">
          {submittedEmail && (
            <p className="text-foreground">
              Sent to <span className="font-semibold">{submittedEmail}</span>
            </p>
          )}
          <p>
            If you don&apos;t see it within a couple of minutes, check your spam
            folder or request another link.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={ROUTES.LOGIN}
            className={buttonVariants({ size: "lg", className: "w-full rounded-xl" })}
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {t("forgotPassword.confirmation.backToLogin")}
          </Link>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setPageState("form");
              setSubmitError(null);
            }}
            className="text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-xs">
          <KeyRound className="size-5" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("forgotPassword.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("forgotPassword.description")}
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label={t("forgotPassword.title")}
        className="space-y-4"
      >
        <div className="space-y-1.5">
          <Label htmlFor={emailId} className="text-xs font-semibold">
            {t("forgotPassword.emailLabel")}
          </Label>
          <Input
            ref={emailInputRef}
            id={emailId}
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={t("forgotPassword.emailPlaceholder")}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (submitError === "invalidEmail") setSubmitError(null);
            }}
            leadingIcon={<Mail />}
            invalid={submitError === "invalidEmail"}
            aria-describedby={submitError ? errorId : undefined}
            className="rounded-xl"
            disabled={isSubmitting}
            required
          />
        </div>

        {submitError && (
          <Alert id={errorId} variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>
              {t(`forgotPassword.errors.${submitError}` as never)}
            </AlertDescription>
          </Alert>
        )}

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText={t("forgotPassword.submitting")}
          className="w-full rounded-xl"
        >
          {t("forgotPassword.submit")}
        </Button>
      </form>

      {/* Back to login */}
      <div className="mt-6 text-center">
        <Link
          href={ROUTES.LOGIN}
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "text-muted-foreground hover:text-foreground",
          })}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          {t("forgotPassword.backToLogin")}
        </Link>
      </div>
    </div>
  );
}
