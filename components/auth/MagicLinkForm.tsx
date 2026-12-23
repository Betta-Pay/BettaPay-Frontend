"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Mail, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@/components/ui";
import { announce } from "@/lib/utils/announce";

const RESEND_COOLDOWN_SECONDS = 60;
const DEFAULT_EXPIRY_SECONDS = 900;
const EMAIL_ERROR_ID = "magic-link-email-error";

type State =
  | { status: "idle" }
  /** `resendExpiresInSeconds` is set when resending, so the sent card stays up. */
  | { status: "sending"; email: string; resendExpiresInSeconds?: number }
  | { status: "sent"; email: string; expiresInSeconds: number; resendError?: string }
  | { status: "error"; message: string };

type MagicLinkFormProps = {
  /** Render the email request form expanded on mount (e.g. expired-link recovery). */
  defaultOpen?: boolean;
  /** Hide the Cancel toggle when embedded inside a dedicated recovery card. */
  hideCancel?: boolean;
  /** Label for the collapsed trigger button. */
  triggerLabel?: string;
  /** Label for the form submit CTA button. */
  submitLabel?: string;
};

/**
 * "Email me a magic link" option for the login page (issue #466) and
 * expired-link recovery flow on `/auth/magic`.
 */
export function MagicLinkForm({
  defaultOpen = false,
  hideCancel = false,
  triggerLabel = "Email me a magic link",
  submitLabel = "Send link",
}: MagicLinkFormProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (cooldownUntil <= 0) return;

    const syncCooldown = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));
      setCooldownSeconds(remaining);
      if (remaining === 0) setCooldownUntil(0);
    };

    const interval = window.setInterval(syncCooldown, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownUntil]);

  async function sendLink(
    address: string,
    fromSentState: boolean,
    previousExpiresInSeconds = DEFAULT_EXPIRY_SECONDS,
  ) {
    const trimmed = address.trim();
    if (!trimmed) {
      const message = "Email address is required.";
      setState({ status: "error", message });
      inputRef.current?.focus();
      announce(message);
      return;
    }
    setState({
      status: "sending",
      email: trimmed,
      resendExpiresInSeconds: fromSentState ? previousExpiresInSeconds : undefined,
    });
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
        expiresInSeconds: body.expiresInSeconds ?? DEFAULT_EXPIRY_SECONDS,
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

  function handleOpen() {
    // Commit the form first so focus moves within the same user gesture.
    flushSync(() => setOpen(true));
    inputRef.current?.focus();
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
        onClick={handleOpen}
        className="w-full rounded-xl"
      >
        <Mail className="size-4" aria-hidden="true" />
        {triggerLabel}
      </Button>
    );
  }

  const isResending =
    state.status === "sending" && state.resendExpiresInSeconds !== undefined;

  if (state.status === "sent" || isResending) {
    const expiresInSeconds =
      (state.status === "sent" ? state.expiresInSeconds : state.resendExpiresInSeconds) ??
      DEFAULT_EXPIRY_SECONDS;
    const resendError = state.status === "sent" ? state.resendError : undefined;
    const minutes = Math.max(1, Math.round(expiresInSeconds / 60));
    const isCooldownActive = cooldownSeconds > 0;

    return (
      <Alert
        variant="success"
        role="status"
        // The countdown would be re-read every second; announce() covers updates.
        aria-live="off"
        className="text-left"
        data-testid="magic-link-sent-card"
      >
        <CheckCircle2 aria-hidden="true" />
        <AlertTitle>Check your inbox</AlertTitle>
        <AlertDescription>
          <p>
            If <span className="font-medium text-foreground">{state.email}</span> has an
            account, a sign-in link is on its way. It expires in about {minutes} minute
            {minutes === 1 ? "" : "s"} and can only be used once.
          </p>
          {resendError && (
            <p role="alert" className="mt-2 text-xs font-medium text-destructive">
              {resendError}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isCooldownActive || isResending}
              onClick={handleResend}
              className="tabular-nums"
              data-testid="magic-link-resend-button"
            >
              {isResending
                ? "Resending…"
                : isCooldownActive
                  ? `Resend link in ${cooldownSeconds}s`
                  : "Resend link"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isResending}
              onClick={handleUseDifferentEmail}
            >
              Use a different email
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  const isSending = state.status === "sending";
  const hasError = state.status === "error";

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-3"
      data-testid="magic-link-input-form"
    >
      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="text-xs font-semibold text-foreground">
          Email address
        </Label>
        <Input
          ref={inputRef}
          id={inputId}
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (hasError) setState({ status: "idle" });
          }}
          placeholder="you@company.com"
          leadingIcon={<Mail />}
          invalid={hasError}
          aria-describedby={hasError ? EMAIL_ERROR_ID : undefined}
          disabled={isSending}
          className="rounded-xl"
        />
      </div>
      {state.status === "error" && (
        <p id={EMAIL_ERROR_ID} className="text-xs font-medium text-destructive" role="alert">
          {state.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          loading={isSending}
          loadingText="Sending link…"
          className="flex-1 rounded-xl"
        >
          {submitLabel}
        </Button>
        {!hideCancel && (
          <Button
            type="button"
            variant="outline"
            disabled={isSending}
            onClick={handleCancel}
            className="rounded-xl"
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
