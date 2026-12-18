"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MailCheck,
  RotateCw,
} from "lucide-react";
import { Button, Input, Label } from "@/components/ui";
import { announce } from "@/lib/utils/announce";

const RESEND_COOLDOWN_SECONDS = 60;

type State =
  | { status: "idle" }
  | { status: "sending"; email: string }
  | { status: "sent"; email: string; expiresInSeconds: number; resendError?: string }
  | { status: "error"; message: string };

function isEmailValid(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * "Email me a magic link" option for the login page (issue #466). Sits
 * alongside the password and wallet paths, which are unchanged.
 */
export function MagicLinkForm() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || state.status === "sent") return;
    emailInputRef.current?.focus();
  }, [open, state.status]);

  useEffect(() => {
    if (cooldownUntil <= 0) {
      setCooldownSeconds(0);
      return;
    }

    const syncCooldown = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownSeconds(remaining);
      if (remaining === 0) {
        setCooldownUntil(0);
      }
    };

    syncCooldown();
    const interval = window.setInterval(syncCooldown, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownUntil]);

  async function sendLink(
    targetEmail: string,
    fromSentState = false,
    previousExpiresInSeconds = 900
  ) {
    const trimmed = targetEmail.trim();
    if (!trimmed) {
      setState({ status: "error", message: "Email address is required." });
      emailInputRef.current?.focus();
      announce("Email address is required.");
      return;
    }
    if (!isEmailValid(trimmed)) {
      setState({ status: "error", message: "Please enter a valid email address." });
      emailInputRef.current?.focus();
      announce("Please enter a valid email address.");
      return;
    }

    setState({ status: "sending", email: trimmed });
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        expiresInSeconds?: number;
      };
      if (!res.ok) {
        const message = body.error ?? "Could not send the link. Try again.";
        if (fromSentState) {
          setState({
            status: "sent",
            email: trimmed,
            expiresInSeconds: previousExpiresInSeconds,
            resendError: message,
          });
        } else {
          setState({ status: "error", message });
        }
        announce(message);
        return;
      }

      setCooldownUntil(Date.now() + RESEND_COOLDOWN_SECONDS * 1000);
      setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      setState({
        status: "sent",
        email: trimmed,
        expiresInSeconds: body.expiresInSeconds ?? 900,
      });
      announce(`Sign-in link sent to ${trimmed}. Check your inbox.`);
    } catch {
      const message = "Network error. Try again.";
      if (fromSentState) {
        setState({
          status: "sent",
          email: trimmed,
          expiresInSeconds: previousExpiresInSeconds,
          resendError: message,
        });
      } else {
        setState({ status: "error", message });
      }
      announce(message);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendLink(email, false);
  }

  function handleResend() {
    if (cooldownSeconds > 0 || state.status !== "sent") return;
    void sendLink(state.email, true, state.expiresInSeconds);
  }

  function handleUseDifferentEmail() {
    setCooldownUntil(0);
    setCooldownSeconds(0);
    setState({ status: "idle" });
  }

  function handleCancel() {
    setOpen(false);
    setCooldownUntil(0);
    setCooldownSeconds(0);
    setState({ status: "idle" });
  }

  if (!open) {
    return (
      <Button
        type="button"
        variant="outline"
        aria-expanded={false}
        onClick={() => setOpen(true)}
        className="w-full justify-center gap-2 font-medium"
      >
        <Mail className="h-4 w-4" aria-hidden="true" />
        <span>Email me a magic link</span>
      </Button>
    );
  }

  if (state.status === "sent") {
    const minutes = Math.max(1, Math.round(state.expiresInSeconds / 60));
    const isCooldownActive = cooldownSeconds > 0;

    return (
      <div
        key="magic-link-sent"
        data-testid="magic-link-sent-card"
        className="rounded-xl border border-status-ok-border bg-card p-4 text-sm shadow-xs animate-in fade-in slide-in-from-bottom-1 duration-200 motion-reduce:animate-none"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-status-ok-border bg-status-ok-bg text-status-ok"
          >
            <MailCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-status-ok" aria-hidden="true" />
              <span>Check your inbox</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              If <span className="font-medium text-foreground">{state.email}</span> has an
              account, a sign-in link is on its way. It expires in about {minutes} minute
              {minutes === 1 ? "" : "s"} and can only be used once.
            </p>
          </div>
        </div>

        {state.resendError && (
          <p
            role="alert"
            className="mt-3 flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{state.resendError}</span>
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isCooldownActive}
            onClick={handleResend}
            className="flex-1 justify-center gap-1.5"
            data-testid="magic-link-resend-button"
          >
            {isCooldownActive ? (
              <>
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">Resend link in {cooldownSeconds}s</span>
              </>
            ) : (
              <>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Resend link</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleUseDifferentEmail}
          >
            Use a different email
          </Button>
        </div>
      </div>
    );
  }

  const isSending = state.status === "sending";
  const hasError = state.status === "error";

  return (
    <form
      key="magic-link-input"
      onSubmit={handleSubmit}
      noValidate
      aria-label="Send a magic sign-in link"
      data-testid="magic-link-input-form"
      className="space-y-3 rounded-xl border border-border bg-muted/30 p-4 dark:bg-muted/20 animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none"
    >
      <div className="space-y-1.5">
        <Label htmlFor="magic-link-email" error={hasError}>
          Email address
        </Label>
        <Input
          ref={emailInputRef}
          id="magic-link-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state.status === "error") setState({ status: "idle" });
          }}
          placeholder="you@company.com"
          aria-invalid={hasError}
          aria-describedby={hasError ? "magic-link-email-error" : undefined}
          disabled={isSending}
          required
        />
        {state.status === "error" && (
          <p
            id="magic-link-email-error"
            role="alert"
            className="mt-1 flex items-center gap-1.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{state.message}</span>
          </p>
        )}
      </div>

      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={isSending}
          className="flex-1 font-semibold"
        >
          {isSending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending…</span>
            </>
          ) : (
            "Send link"
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isSending}
          onClick={handleCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
