"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Building2,
  Check,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Mail,
  User,
} from "lucide-react";

import {
  Badge,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui";
import { useNotify } from "@/lib/hooks/useNotify";
import { announce } from "@/lib/utils/announce";
import { ROUTES } from "@/lib/navigation/routes";
import { cn } from "@/lib/utils";

type RegisterResponse = {
  token?: unknown;
  accessToken?: unknown;
  data?: { token?: unknown; accessToken?: unknown };
  message?: string;
  error?: string;
};

type FormErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
};

const BUSINESS_TYPE_OPTIONS = [
  { value: "individual", label: "Individual" },
  { value: "sole_proprietor", label: "Sole Proprietor" },
  { value: "llc", label: "LLC" },
  { value: "corporation", label: "Corporation" },
] as const;

const BUSINESS_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  BUSINESS_TYPE_OPTIONS.map((opt) => [opt.value, opt.label])
);

const COUNTRY_OPTIONS = [
  "Nigeria",
  "Ghana",
  "Kenya",
  "South Africa",
  "United Kingdom",
  "United States",
  "Canada",
] as const;

type PasswordStrengthLevel = {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
};

const STRENGTH_LEVELS: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthLevel> = {
  0: {
    score: 0,
    label: "Enter password",
    barClass: "bg-border",
    textClass: "text-muted-foreground",
  },
  1: {
    score: 1,
    label: "Weak",
    barClass: "bg-status-down",
    textClass: "text-status-down",
  },
  2: {
    score: 2,
    label: "Fair",
    barClass: "bg-status-warn",
    textClass: "text-status-warn",
  },
  3: {
    score: 3,
    label: "Good",
    barClass: "bg-status-info",
    textClass: "text-status-info",
  },
  4: {
    score: 4,
    label: "Strong",
    barClass: "bg-status-ok",
    textClass: "text-status-ok",
  },
};

function evaluatePasswordStrength(password: string) {
  const checks = [
    { id: "length", label: "8+ characters", met: password.length >= 8 },
    {
      id: "case",
      label: "Upper & lowercase",
      met: /[a-z]/.test(password) && /[A-Z]/.test(password),
    },
    { id: "number", label: "Number", met: /[0-9]/.test(password) },
    { id: "special", label: "Symbol", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const metCount = checks.filter((item) => item.met).length as 0 | 1 | 2 | 3 | 4;
  const level =
    password.length === 0
      ? STRENGTH_LEVELS[0]
      : STRENGTH_LEVELS[(Math.max(1, metCount) as 1 | 2 | 3 | 4)];

  return { checks, level };
}

/** Pull the JWT out of the backend's registration response, if it sent one. */
function extractToken(body: RegisterResponse): string | null {
  const candidates = [
    body.token,
    body.accessToken,
    body.data?.token,
    body.data?.accessToken,
  ];
  const token = candidates.find(
    (t): t is string => typeof t === "string" && t.length > 0
  );
  return token ?? null;
}

export default function RegisterPage() {
  const router = useRouter();
  const notify = useNotify();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [country, setCountry] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);
  const confirmPasswordInputRef = useRef<HTMLInputElement>(null);
  const termsCheckboxRef = useRef<HTMLInputElement>(null);

  const personalHeadingId = useId();
  const businessHeadingId = useId();
  const securityHeadingId = useId();
  const strengthId = useId();

  const strength = useMemo(
    () => evaluatePasswordStrength(password),
    [password]
  );

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  const isEmailValid = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fieldErrors: Array<{
      field: keyof FormErrors;
      message: string;
      element: HTMLElement | null;
    }> = [];

    if (!name.trim()) {
      fieldErrors.push({
        field: "name",
        message: "Full name is required",
        element: nameInputRef.current,
      });
    }

    if (!email.trim()) {
      fieldErrors.push({
        field: "email",
        message: "Email address is required",
        element: emailInputRef.current,
      });
    } else if (!isEmailValid(email)) {
      fieldErrors.push({
        field: "email",
        message: "Please enter a valid email address",
        element: emailInputRef.current,
      });
    }

    if (!password) {
      fieldErrors.push({
        field: "password",
        message: "Password is required",
        element: passwordInputRef.current,
      });
    } else if (password.length < 8) {
      fieldErrors.push({
        field: "password",
        message: "Password must be at least 8 characters",
        element: passwordInputRef.current,
      });
    }

    if (password && confirmPassword !== password) {
      fieldErrors.push({
        field: "confirmPassword",
        message: "Passwords do not match",
        element: confirmPasswordInputRef.current,
      });
    }

    if (!termsAccepted) {
      fieldErrors.push({
        field: "terms",
        message: "You must agree to the Terms of Service and Privacy Policy",
        element: termsCheckboxRef.current,
      });
    }

    if (fieldErrors.length > 0) {
      const newErrors: FormErrors = {};
      for (const item of fieldErrors) {
        newErrors[item.field] = item.message;
      }
      setErrors(newErrors);
      fieldErrors[0].element?.focus();
      announce(fieldErrors[0].message);
      return;
    }

    setErrors({});

    setIsSubmitting(true);
    try {
      // Register against the backend, then open a session with the JWT it
      // issues (issue #1128). We never fabricate a token: if the backend
      // doesn't return one (e.g. email verification is required first), the
      // user is sent to sign in instead of getting a cookie that fails
      // verification on the very next API call.
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "";
      const payload: Record<string, string> = {
        name: name.trim(),
        email: email.trim(),
        password,
      };
      if (businessName.trim()) payload.businessName = businessName.trim();
      if (businessType) payload.businessType = businessType;
      if (country) payload.country = country;

      const registerRes = await fetch(`${apiBase}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await registerRes
        .json()
        .catch(() => ({}))) as RegisterResponse;

      if (!registerRes.ok) {
        notify.error(
          registerRes.status === 409
            ? "An account with this email already exists. Try signing in instead."
            : body.message ||
                body.error ||
                "Could not complete registration. Please try again."
        );
        return;
      }

      const token = extractToken(body);
      if (!token) {
        notify.success(
          "Account created. Check your email to verify your account, then sign in."
        );
        router.push(
          `${ROUTES.LOGIN}?registered=1&email=${encodeURIComponent(
            email.trim()
          )}`
        );
        return;
      }

      // /api/auth/session is this app's own route (it sets same-origin cookies).
      const sessionRes = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token }),
      });

      if (sessionRes.ok) {
        notify.success("Account created successfully");
        router.push(ROUTES.DASHBOARD);
      } else {
        notify.error(
          "Your account was created, but we could not sign you in. Please sign in."
        );
        router.push(ROUTES.LOGIN);
      }
    } catch {
      notify.error("Registration failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
      {/* Heading */}
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Start accepting and converting global stablecoin payments today.
        </p>
      </div>

      {/* Registration form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        aria-label="Create account form"
        className="space-y-6"
      >
        {/* Group 1: Personal fields */}
        <div
          role="group"
          aria-labelledby={personalHeadingId}
          className="space-y-3.5"
        >
          <p
            id={personalHeadingId}
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Personal details
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="register-name" className="text-xs font-semibold">
              Full Name
            </Label>
            <Input
              ref={nameInputRef}
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name)
                  setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              leadingIcon={<User />}
              invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              className="rounded-xl"
              disabled={isSubmitting}
              required
            />
            {errors.name && (
              <p
                id="register-name-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="register-email" className="text-xs font-semibold">
              Email address
            </Label>
            <Input
              ref={emailInputRef}
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="merchant@bettapay.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email)
                  setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              leadingIcon={<Mail />}
              invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "register-email-error" : undefined
              }
              className="rounded-xl"
              disabled={isSubmitting}
              required
            />
            {errors.email && (
              <p
                id="register-email-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.email}
              </p>
            )}
          </div>
        </div>

        {/* Group 2: Business fields */}
        <div
          role="group"
          aria-labelledby={businessHeadingId}
          className="space-y-3.5 rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p
              id={businessHeadingId}
              className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Business profile
            </p>
            <Badge variant="neutral">Optional</Badge>
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="register-business-name"
              className="text-xs font-semibold"
            >
              Business Name
            </Label>
            <Input
              id="register-business-name"
              name="businessName"
              type="text"
              autoComplete="organization"
              placeholder="Acme Technologies Ltd"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              leadingIcon={<Building2 />}
              className="rounded-xl bg-background dark:bg-card"
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label
                htmlFor="register-business-type"
                className="text-xs font-semibold"
              >
                Business Type
              </Label>
              <Select
                value={businessType || null}
                onValueChange={(value) =>
                  setBusinessType((value as string | null) ?? "")
                }
                disabled={isSubmitting}
              >
                <SelectTrigger
                  id="register-business-type"
                  className="w-full rounded-xl"
                >
                  <SelectValue placeholder="Select type">
                    {(value: unknown) =>
                      typeof value === "string" && value in BUSINESS_TYPE_LABELS
                        ? BUSINESS_TYPE_LABELS[value]
                        : null
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="register-country"
                className="text-xs font-semibold"
              >
                Country
              </Label>
              <Select
                value={country || null}
                onValueChange={(value) =>
                  setCountry((value as string | null) ?? "")
                }
                disabled={isSubmitting}
              >
                <SelectTrigger
                  id="register-country"
                  className="w-full rounded-xl"
                >
                  <Globe
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <SelectValue placeholder="Select country" />
                </SelectTrigger>
                <SelectContent>
                  {COUNTRY_OPTIONS.map((option) => (
                    <SelectItem key={option} value={option}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Group 3: Password & strength meter */}
        <div
          role="group"
          aria-labelledby={securityHeadingId}
          className="space-y-3.5"
        >
          <p
            id={securityHeadingId}
            className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Security
          </p>

          <div className="space-y-2">
            <Label
              htmlFor="register-password"
              className="text-xs font-semibold"
            >
              Password
            </Label>
            <Input
              ref={passwordInputRef}
              id="register-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errors.password)
                  setErrors((prev) => ({ ...prev, password: undefined }));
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
              invalid={Boolean(errors.password)}
              aria-describedby={`${strengthId}${
                errors.password ? " register-password-error" : ""
              }`}
              className="rounded-xl"
              disabled={isSubmitting}
              required
            />

            {/* Responsive password strength meter */}
            <div
              id={strengthId}
              className="space-y-2 rounded-xl border border-border/80 bg-muted/30 p-3"
              aria-live="polite"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-muted-foreground">
                  Password strength
                </span>
                <span
                  data-testid="password-strength-label"
                  className={cn("font-semibold", strength.level.textClass)}
                >
                  {strength.level.label}
                </span>
              </div>

              <div
                className="grid grid-cols-4 gap-1.5"
                role="progressbar"
                aria-label="Password strength"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={strength.level.score}
              >
                {[1, 2, 3, 4].map((segment) => (
                  <span
                    key={segment}
                    className={cn(
                      "h-1.5 rounded-full transition-colors duration-200 motion-reduce:transition-none",
                      strength.level.score >= segment
                        ? strength.level.barClass
                        : "bg-border"
                    )}
                  />
                ))}
              </div>

              <ul className="grid grid-cols-2 gap-x-3 gap-y-1 pt-0.5 text-[11px]">
                {strength.checks.map((item) => (
                  <li
                    key={item.id}
                    className={cn(
                      "flex items-center gap-1.5 transition-colors",
                      item.met
                        ? "font-medium text-status-ok"
                        : "text-muted-foreground"
                    )}
                  >
                    <Check
                      className={cn(
                        "size-3 shrink-0",
                        item.met ? "opacity-100" : "opacity-35"
                      )}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>

            {errors.password && (
              <p
                id="register-password-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor="register-confirm-password"
              className="text-xs font-semibold"
            >
              Confirm Password
            </Label>
            <Input
              ref={confirmPasswordInputRef}
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirmPassword)
                  setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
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
              invalid={Boolean(errors.confirmPassword || passwordsMismatch)}
              aria-describedby={
                errors.confirmPassword ? "register-confirm-error" : undefined
              }
              className="rounded-xl"
              disabled={isSubmitting}
              required
            />
            {errors.confirmPassword ? (
              <p
                id="register-confirm-error"
                role="alert"
                className="text-xs font-medium text-destructive"
              >
                {errors.confirmPassword}
              </p>
            ) : passwordsMatch ? (
              <p className="flex items-center gap-1 text-xs font-medium text-status-ok">
                <Check className="size-3.5" aria-hidden="true" />
                Passwords match
              </p>
            ) : passwordsMismatch ? (
              <p className="text-xs font-medium text-destructive">
                Passwords do not match
              </p>
            ) : null}
          </div>
        </div>

        {/* Terms checkbox */}
        <div className="space-y-1.5">
          <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/20 p-3">
            <input
              ref={termsCheckboxRef}
              id="register-terms"
              name="terms"
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => {
                setTermsAccepted(e.target.checked);
                if (errors.terms)
                  setErrors((prev) => ({ ...prev, terms: undefined }));
              }}
              aria-invalid={Boolean(errors.terms)}
              aria-describedby={errors.terms ? "register-terms-error" : undefined}
              disabled={isSubmitting}
              required
              className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
            <label
              htmlFor="register-terms"
              className="cursor-pointer text-xs leading-relaxed text-muted-foreground"
            >
              I agree to the{" "}
              <Link
                href="/terms"
                className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
              >
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link
                href="/privacy"
                className="font-semibold text-foreground underline underline-offset-4 hover:text-primary"
              >
                Privacy Policy
              </Link>
              .
            </label>
          </div>
          {errors.terms && (
            <p
              id="register-terms-error"
              role="alert"
              className="text-xs font-medium text-destructive"
            >
              {errors.terms}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingText="Creating account…"
          className="w-full rounded-xl"
        >
          Create Account
        </Button>
      </form>

      {/* Sign in link */}
      <div className="mt-6 text-center">
        <span className="text-xs text-muted-foreground">
          Already have an account?{" "}
        </span>
        <Link
          href={ROUTES.LOGIN}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
