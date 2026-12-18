"use client";

import { useId, useState } from "react";
import { Mail, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle, Button, Input, Label } from "@/components/ui";

type State =
  | { status: "idle" }
  | { status: "sending"; email: string }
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
  const inputId = useId();
  const errorId = useId();

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setState({ status: "error", message: "Please enter your email address." });
      return;
    }
    setState({ status: "sending" });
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
        onClick={() => setOpen(true)}
        className="w-full rounded-xl"
      >
        <Mail className="size-4" aria-hidden="true" />
        {triggerLabel}
      </Button>
    );
  }

  if (state.status === "sent") {
    const minutes = Math.max(1, Math.round(state.expiresInSeconds / 60));
    const isCooldownActive = cooldownSeconds > 0;

    return (
      <Alert variant="success" role="status" aria-live="polite" className="text-left">
        <CheckCircle2 aria-hidden="true" />
        <AlertTitle>Check your inbox</AlertTitle>
        <AlertDescription>
          <p>
            If <span className="font-medium text-foreground">{state.email}</span> has an
            account, a sign-in link is on its way. It expires in about {minutes} minute
            {minutes === 1 ? "" : "s"} and can only be used once.
          </p>
          <button
            type="button"
            onClick={() => setState({ status: "idle" })}
            className="mt-2.5 text-xs font-semibold underline underline-offset-4 hover:opacity-80"
          >
            Use a different email or resend
          </button>
        </AlertDescription>
      </Alert>
    );
  }

  const isSending = state.status === "sending";
  const hasError = state.status === "error";

  return (
    <form onSubmit={send} noValidate className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="text-xs font-semibold text-foreground">
          Email address
        </Label>
        <Input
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
          aria-describedby={hasError ? errorId : undefined}
          disabled={isSending}
          className="rounded-xl"
        />
      </div>
      {state.status === "error" && (
        <p id={errorId} className="text-xs font-medium text-destructive" role="alert">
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
            onClick={() => {
              setOpen(false);
              setState({ status: "idle" });
            }}
            className="rounded-xl"
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
