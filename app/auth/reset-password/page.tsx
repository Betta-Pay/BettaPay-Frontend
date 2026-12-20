"use client";

import { Suspense, useCallback, useId, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  buttonVariants,
  Input,
  Label,
  Progress,
} from "@/components/ui";
import { useAppTranslation } from "@/lib/i18n/useAppTranslation";
import { ROUTES } from "@/lib/navigation/routes";
import { STATUS_TONE_BADGE } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

type PageState = "form" | "success";

type SubmitError =
  | "tokenExpired"
  | "tokenInvalid"
  | "passwordMismatch"
  | "passwordWeak"
  | "tooManyRequests"
  | "generic"
  | null;

interface PasswordRequirement {
  key: string;
  test: (pw: string) => boolean;
}

const PASSWORD_REQUIREMENTS: PasswordRequirement[] = [
  { key: "minLength", test: (pw) => pw.length >= 8 },
  { key: "uppercase", test: (pw) => /[A-Z]/.test(pw) },
  { key: "lowercase", test: (pw) => /[a-z]/.test(pw) },
  { key: "number", test: (pw) => /[0-9]/.test(pw) },
  { key: "special", test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

function ResetPasswordFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-3 py-10 text-center"
    >
      <Loader2
        className="size-6 animate-spin text-primary motion-reduce:animate-none"
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">Loading password reset&hellip;</p>
    </div>
  );
}

function ResetPasswordContent() {
  const { t } = useAppTranslation();
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") ?? "";

  const [pageState, setPageState] = useState<PageState>("form");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmInputRef = useRef<HTMLInputElement>(null);
  const passwordId = useId();
  const confirmId = useId();
  const errorId = useId();
  const requirementsId = useId();

  const requirementsMet = useMemo(
    () =>
      PASSWORD_REQUIREMENTS.map((req) => ({
        ...req,
        met: req.test(password),
      })),
    [password]
  );

  const metCount = useMemo(
    () => requirementsMet.filter((req) => req.met).length,
    [requirementsMet]
  );

  const allRequirementsMet = metCount === requirementsMet.length;

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const handleSubmit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setSubmitError(null);

      if (!allRequirementsMet) {
        setSubmitError("passwordWeak");
        passwordInputRef.current?.focus();
        return;
      }

      if (password !== confirmPassword) {
        setSubmitError("passwordMismatch");
        confirmInputRef.current?.focus();
        return;
      }

      if (!token) {
        setSubmitError("tokenInvalid");
        return;
      }

      setIsSubmitting(true);

      try {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, password }),
        });

        if (res.status === 429) {
          setSubmitError("tooManyRequests");
          return;
        }

        if (res.status === 410) {
          setSubmitError("tokenExpired");
          return;
        }

        if (res.status === 400) {
          setSubmitError("tokenInvalid");
          return;
        }

        if (!res.ok) {
          setSubmitError("generic");
          return;
        }

        setPageState("success");
      } catch {
        setSubmitError("generic");
      } finally {
        setIsSubmitting(false);
      }
    },
    [allRequirementsMet, confirmPassword, password, token]
  );

  if (pageState === "success") {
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
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </div>

        <Badge variant="success" className="mb-3">
          <CheckCircle2 aria-hidden="true" />
          Password updated
        </Badge>

        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          {t("resetPassword.success.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("resetPassword.success.description")}
        </p>

        <div className="mt-6">
          <Link
            href={ROUTES.LOGIN}
            className={buttonVariants({ size: "lg", className: "w-full rounded-xl" })}
          >
            {t("resetPassword.success.loginLink")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="w-full text-center animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
        <div
          className={cn(
            "mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border shadow-xs",
            STATUS_TONE_BADGE.down
          )}
        >
          <XCircle className="size-7" aria-hidden="true" />
        </div>

        <Badge variant="error" className="mb-3">
          <XCircle aria-hidden="true" />
          Invalid link
        </Badge>

        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          Invalid reset link
        </h1>

        <Alert variant="destructive" className="mt-4 text-left">
          <XCircle aria-hidden="true" />
          <AlertDescription>{t("resetPassword.errors.tokenInvalid")}</AlertDescription>
        </Alert>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={ROUTES.FORGOT_PASSWORD}
            className={buttonVariants({ size: "lg", className: "w-full rounded-xl" })}
          >
            {t("forgotPassword.title")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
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

  const progressPct = Math.round((metCount / requirementsMet.length) * 100);

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
      {/* Header */}
      <div className="mb-6">
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-xs">
          <ShieldCheck className="size-5" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("resetPassword.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {t("resetPassword.description")}
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label={t("resetPassword.title")}
        className="space-y-5"
      >
        {/* New password field */}
        <div className="space-y-2">
          <Label htmlFor={passwordId} className="text-xs font-semibold">
            {t("resetPassword.newPasswordLabel")}
          </Label>
          <Input
            ref={passwordInputRef}
            id={passwordId}
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder={t("resetPassword.newPasswordPlaceholder")}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (submitError === "passwordWeak") setSubmitError(null);
            }}
            leadingIcon={<Lock />}
            trailingIcon={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            }
            invalid={submitError === "passwordWeak"}
            aria-describedby={`${requirementsId}${submitError ? ` ${errorId}` : ""}`}
            className="rounded-xl"
            disabled={isSubmitting}
            required
          />
        </div>

        {/* Live password requirements checklist */}
        <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-foreground">
              Password requirements
            </span>
            <Badge
              variant={allRequirementsMet ? "success" : "neutral"}
              data-testid="requirements-count"
            >
              {allRequirementsMet ? (
                <Check aria-hidden="true" />
              ) : (
                <ShieldCheck aria-hidden="true" />
              )}
              {metCount}/{requirementsMet.length} met
            </Badge>
          </div>

          <Progress
            value={progressPct}
            variant={allRequirementsMet ? "success" : "default"}
            size="sm"
            label="Password requirements progress"
          />

          <ul
            id={requirementsId}
            className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
            aria-label="Password requirements"
            aria-live="polite"
          >
            {requirementsMet.map((req) => (
              <li
                key={req.key}
                data-met={req.met ? "true" : "false"}
                className={cn(
                  "flex items-center gap-2 text-xs transition-colors",
                  req.met
                    ? "font-medium text-status-ok"
                    : "text-muted-foreground"
                )}
              >
                {req.met ? (
                  <span className="flex size-4 shrink-0 items-center justify-center rounded-full border border-status-ok-border bg-status-ok-bg text-status-ok">
                    <Check className="size-2.5" aria-hidden="true" />
                  </span>
                ) : (
                  <Circle
                    className="size-4 shrink-0 text-muted-foreground/50"
                    aria-hidden="true"
                  />
                )}
                <span>
                  <span className="sr-only">
                    {req.met ? "Met: " : "Not met: "}
                  </span>
                  {t(`resetPassword.requirements.${req.key}` as never)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Confirm password field */}
        <div className="space-y-1.5">
          <Label htmlFor={confirmId} className="text-xs font-semibold">
            {t("resetPassword.confirmPasswordLabel")}
          </Label>
          <Input
            ref={confirmInputRef}
            id={confirmId}
            name="confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder={t("resetPassword.confirmPasswordPlaceholder")}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (submitError === "passwordMismatch") setSubmitError(null);
            }}
            leadingIcon={<Lock />}
            trailingIcon={
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
                aria-pressed={showConfirmPassword}
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" aria-hidden="true" />
                ) : (
                  <Eye className="size-4" aria-hidden="true" />
                )}
              </button>
            }
            invalid={submitError === "passwordMismatch" || passwordsMismatch}
            aria-describedby={submitError ? errorId : undefined}
            className="rounded-xl"
            disabled={isSubmitting}
            required
          />
          {passwordsMatch ? (
            <p className="flex items-center gap-1 text-xs font-medium text-status-ok">
              <Check className="size-3.5" aria-hidden="true" />
              Passwords match
            </p>
          ) : passwordsMismatch ? (
            <p className="text-xs font-medium text-destructive">
              {t("resetPassword.errors.passwordMismatch")}
            </p>
          ) : null}
        </div>

        {/* Error alert */}
        {submitError && (
          <Alert id={errorId} variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>
              <p>{t(`resetPassword.errors.${submitError}` as never)}</p>
              {(submitError === "tokenExpired" ||
                submitError === "tokenInvalid") && (
                <Link
                  href={ROUTES.FORGOT_PASSWORD}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4 hover:opacity-80"
                >
                  {t("forgotPassword.title")}
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              )}
            </AlertDescription>
          </Alert>
        )}

        {/* Submit */}
        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText={t("resetPassword.submitting")}
          className="w-full rounded-xl"
        >
          {t("resetPassword.submit")}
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
