"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { MagicLinkForm } from "@/components/auth/MagicLinkForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ROUTES } from "@/lib/navigation/routes";
import { STATUS_TONE_BADGE, type StatusTone } from "@/lib/status/palette";
import { cn } from "@/lib/utils";

type State =
  | { status: "verifying" }
  | { status: "success"; redirectTo: string }
  | { status: "error"; code: string; message: string };

type ErrorMeta = {
  icon: LucideIcon;
  tone: StatusTone;
  badgeVariant: BadgeProps["variant"];
  alertVariant: "warning" | "destructive";
  badgeLabel: string;
  title: string;
};

const ERROR_META: Record<string, ErrorMeta> = {
  expired: {
    icon: Clock,
    tone: "warn",
    badgeVariant: "warning",
    alertVariant: "warning",
    badgeLabel: "Link expired",
    title: "This magic link has expired",
  },
  used: {
    icon: ShieldAlert,
    tone: "warn",
    badgeVariant: "warning",
    alertVariant: "warning",
    badgeLabel: "Already used",
    title: "This link was already used",
  },
  network: {
    icon: WifiOff,
    tone: "down",
    badgeVariant: "error",
    alertVariant: "destructive",
    badgeLabel: "Connection error",
    title: "Couldn’t verify your link",
  },
  invalid: {
    icon: XCircle,
    tone: "down",
    badgeVariant: "error",
    alertVariant: "destructive",
    badgeLabel: "Invalid link",
    title: "Sign-in link not valid",
  },
};

function VerifyingCard() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full text-center animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none"
    >
      <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-xs ring-4 ring-primary/5">
        <Loader2
          className="size-6 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      </div>

      <Badge variant="info" className="mb-3">
        <ShieldCheck aria-hidden="true" />
        Verifying link
      </Badge>

      <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
        Signing you in
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Validating your single-use sign-in token and preparing your merchant
        session&hellip;
      </p>

      <div className="mt-6 space-y-3 rounded-xl border border-border bg-muted/40 p-4 text-left">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-foreground">Verification progress</span>
          <span className="text-muted-foreground">Checking token</span>
        </div>
        <Progress value={55} variant="info" size="sm" label="Verifying magic link" />
        <ul className="space-y-1.5 text-xs text-muted-foreground">
          <li className="flex items-center gap-2 text-foreground">
            <span className="size-1.5 rounded-full bg-status-info" aria-hidden="true" />
            Checking single-use token validity
          </li>
          <li className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-border" aria-hidden="true" />
            Establishing secure merchant session
          </li>
        </ul>
      </div>
    </div>
  );
}

function MagicCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params?.get("token") ?? null;
  const [state, setState] = useState<State>({ status: "verifying" });
  const ran = useRef(false);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;

    if (!token) {
      setState({
        status: "error",
        code: "invalid",
        message: "This sign-in link is missing its verification token.",
      });
      return;
    }

    (async () => {
      try {
        const res = await fetch("/api/auth/magic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          message?: string;
          redirectTo?: string;
        };
        if (res.ok && body.ok) {
          const redirectTo = body.redirectTo ?? ROUTES.DASHBOARD;
          setState({ status: "success", redirectTo });
          redirectTimerRef.current = setTimeout(() => {
            router.replace(redirectTo);
          }, 900);
          return;
        }
        setState({
          status: "error",
          code: body.error ?? "invalid",
          message: body.message ?? "This sign-in link could not be verified.",
        });
      } catch {
        setState({
          status: "error",
          code: "network",
          message: "We couldn’t reach the server. Please request a new link or try again.",
        });
      }
    })();
  }, [token, router]);

  if (state.status === "verifying") {
    return <VerifyingCard />;
  }

  if (state.status === "success") {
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
          Verified
        </Badge>

        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          You&apos;re signed in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your magic link has been verified. Redirecting you to your merchant
          workspace&hellip;
        </p>

        <div className="mt-6 space-y-2.5 rounded-xl border border-status-ok-border bg-status-ok-bg/40 p-4 text-left">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-status-ok">Session active</span>
            <span className="text-muted-foreground">Redirecting&hellip;</span>
          </div>
          <Progress
            value={100}
            variant="success"
            size="sm"
            label="Redirecting to dashboard"
          />
        </div>

        <div className="mt-5">
          <Link
            href={state.redirectTo}
            className={buttonVariants({ size: "lg", className: "w-full rounded-xl" })}
          >
            Continue to dashboard
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const meta = ERROR_META[state.code] ?? ERROR_META.invalid;
  const ErrorIcon = meta.icon;

  return (
    <div className="w-full text-center animate-in fade-in slide-in-from-bottom-4 duration-500 motion-reduce:animate-none">
      <div
        className={cn(
          "mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl border shadow-xs",
          STATUS_TONE_BADGE[meta.tone]
        )}
      >
        <ErrorIcon className="size-7" aria-hidden="true" />
      </div>

      <Badge variant={meta.badgeVariant} className="mb-3">
        <ErrorIcon aria-hidden="true" />
        {meta.badgeLabel}
      </Badge>

      <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
        {meta.title}
      </h1>

      <Alert variant={meta.alertVariant} role="alert" className="mt-4 text-left">
        <ErrorIcon aria-hidden="true" />
        <AlertDescription>{state.message}</AlertDescription>
      </Alert>

      <div className="mt-6 space-y-3 rounded-xl border border-border bg-muted/35 p-4 text-left">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">
            Request a new sign-in link
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Magic links expire quickly and can only be used once. Enter your email
            to receive a fresh link.
          </p>
        </div>
        <MagicLinkForm defaultOpen hideCancel submitLabel="Request New Link" />
      </div>

      <div className="mt-5">
        <Link
          href={ROUTES.LOGIN}
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "text-muted-foreground hover:text-foreground",
          })}
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default function MagicLinkCallbackPage() {
  return (
    <Suspense fallback={<VerifyingCard />}>
      <MagicCallback />
    </Suspense>
  );
}
