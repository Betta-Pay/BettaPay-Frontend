"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Clock, Eye, EyeOff, Loader2 } from 'lucide-react';

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Input,
  Label,
} from '@/components/ui';
import { useNotify } from '@/lib/hooks/useNotify';
import { announce } from '@/lib/utils/announce';
import { useAppTranslation } from '@/lib/i18n/useAppTranslation';
import { ROUTES } from '@/lib/navigation/routes';
import { parseRetryAfterSeconds } from '@/lib/store/rateLimitStore';

const DEFAULT_LOCKOUT_SECONDS = 30;

function formatLockoutCountdown(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}m ${String(secs).padStart(2, '0')}s`;
}

export function EmailLoginForm() {
  const { t } = useAppTranslation();
  const notify = useNotify();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const isLockedOut = lockoutSeconds > 0;
  const isEmailValid = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  useEffect(() => {
    if (lockoutUntil <= 0) {
      setLockoutSeconds(0);
      return;
    }

    const syncCountdown = () => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutSeconds(remaining);
      if (remaining === 0) {
        setLockoutUntil(0);
        setFormError('');
        announce('You can try signing in again.');
      }
    };

    syncCountdown();
    const interval = window.setInterval(syncCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [lockoutUntil]);

  const handleEmailLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLockedOut || isSubmitting) return;

    setEmailError('');
    setPasswordError('');
    setFormError('');

    let firstErrorField: HTMLInputElement | null = null;
    let errorMessage = '';

    if (!email.trim()) {
      setEmailError('Email address is required');
      firstErrorField = emailInputRef.current;
      errorMessage = 'Email address is required';
    } else if (!isEmailValid(email)) {
      setEmailError('Please enter a valid email address');
      firstErrorField = emailInputRef.current;
      errorMessage = 'Please enter a valid email address';
    }

    if (!password) {
      setPasswordError('Password is required');
      if (!firstErrorField) {
        firstErrorField = passwordInputRef.current;
        errorMessage = 'Password is required';
      }
    }

    if (firstErrorField) {
      firstErrorField.focus();
      announce(errorMessage);
      return;
    }

    setIsSubmitting(true);
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_URL || '';
      const res = await fetch(`${apiBase}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: `mock_jwt_email_${Date.now()}` }),
      });

      if (res.ok) {
        window.location.href = ROUTES.DASHBOARD;
        return;
      }

      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        retryAfter?: unknown;
        retryAfterSeconds?: unknown;
      };

      if (res.status === 429) {
        const headerRetryAfter =
          res.headers?.get?.('Retry-After') ?? res.headers?.get?.('retry-after');
        const parsedSeconds =
          parseRetryAfterSeconds(headerRetryAfter) ??
          parseRetryAfterSeconds(body.retryAfterSeconds) ??
          parseRetryAfterSeconds(body.retryAfter);
        const seconds =
          parsedSeconds !== null && parsedSeconds > 0
            ? Math.ceil(parsedSeconds)
            : DEFAULT_LOCKOUT_SECONDS;

        setLockoutUntil(Date.now() + seconds * 1000);
        setLockoutSeconds(seconds);
        const throttleMessage =
          body.message || body.error || 'Too many sign-in attempts.';
        setFormError(throttleMessage);
        announce(`${throttleMessage} Try again in ${formatLockoutCountdown(seconds)}.`);
        return;
      }

      const failureMessage =
        body.message || body.error || 'Failed to sign in. Please try again.';
      setFormError(failureMessage);
      notify.error(failureMessage);
    } catch {
      const networkMessage = 'Failed to sign in. Please try again.';
      setFormError(networkMessage);
      notify.error(networkMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleEmailLoginSubmit}
      noValidate
      className="space-y-4 pt-1"
      aria-label="Sign in with email and password"
    >
      {isLockedOut ? (
        <Alert variant="warning" role="alert" data-testid="login-rate-limit-banner">
          <Clock className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Too many sign-in attempts</AlertTitle>
          <AlertDescription>
            <p>
              {formError || 'Too many sign-in attempts.'} Please wait{' '}
              <span
                className="font-mono font-semibold tabular-nums"
                data-testid="login-rate-limit-countdown"
              >
                {formatLockoutCountdown(lockoutSeconds)}
              </span>{' '}
              before trying again.
            </p>
          </AlertDescription>
        </Alert>
      ) : formError ? (
        <Alert variant="destructive" role="alert" data-testid="login-form-error">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="login-email" error={Boolean(emailError)}>
          Email address
        </Label>
        <Input
          ref={emailInputRef}
          id="login-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="merchant@bettapay.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError('');
            if (formError && !isLockedOut) setFormError('');
          }}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'login-email-error' : undefined}
          disabled={isSubmitting}
        />
        {emailError && (
          <p
            id="login-email-error"
            role="alert"
            className="mt-1 flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{emailError}</span>
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="login-password" error={Boolean(passwordError)}>
            Password
          </Label>
          <Link
            href={ROUTES.FORGOT_PASSWORD}
            className="rounded text-xs font-medium text-muted-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {t('login.forgotPassword')}
          </Link>
        </div>
        <div className="relative">
          <Input
            ref={passwordInputRef}
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (passwordError) setPasswordError('');
              if (formError && !isLockedOut) setFormError('');
            }}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? 'login-password-error' : undefined}
            className="pr-12"
            disabled={isSubmitting}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            aria-controls="login-password"
            disabled={isSubmitting}
            className="absolute right-0 top-1/2 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {passwordError && (
          <p
            id="login-password-error"
            role="alert"
            className="mt-1 flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{passwordError}</span>
          </p>
        )}
      </div>

      <Button
        type="submit"
        disabled={isSubmitting || isLockedOut}
        className="w-full font-semibold"
      >
        {isSubmitting ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
        ) : null}
        {isLockedOut ? (
          <span className="tabular-nums">
            Try again in {formatLockoutCountdown(lockoutSeconds)}
          </span>
        ) : (
          'Sign In with Email'
        )}
      </Button>
    </form>
  );
}
