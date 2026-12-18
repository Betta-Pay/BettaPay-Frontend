"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useId, useEffect } from "react";
import {
  MessageCircle,
  Code2,
  Briefcase,
  Mail,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ROUTES } from "@/lib/navigation/routes";
import {
  STATUS_TONE_BADGE,
  STATUS_TONE_DOT,
  type StatusTone,
} from "@/lib/status/palette";
import {
  getOverallStatus,
  mapServicesToComponents,
  type ComponentStatusLevel,
} from "@/lib/status/data";
import type { HealthResponse } from "@/lib/types/health";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SOCIAL_LINKS = [
  { href: "/contact", label: "Contact us", icon: MessageCircle },
  { href: "/docs", label: "API Documentation", icon: Code2 },
  { href: "/about#careers", label: "Careers", icon: Briefcase },
  { href: "/contact", label: "Email us", icon: Mail },
] as const;

const FOOTER_SECTIONS = [
  {
    title: "Product",
    links: [
      { href: ROUTES.LOGIN, label: "Merchant Dashboard" },
      { href: "/payment-links", label: "Payment Links" },
      { href: "/fiat-settlements", label: "Fiat Settlements" },
      { href: "/pricing", label: "Pricing" },
    ],
  },
  {
    title: "Developers",
    links: [
      { href: "/docs", label: "API Documentation" },
      { href: "/guides", label: "Integration Guides" },
      { href: "/sdks", label: "SDKs & Libraries" },
      { href: "/status", label: "Status" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/contact", label: "Contact" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Service" },
    ],
  },
] as const;

const STATUS_LEVEL_TO_TONE: Record<ComponentStatusLevel, StatusTone> = {
  operational: "ok",
  degraded: "warn",
  down: "down",
  unknown: "neutral",
};

// ---------------------------------------------------------------------------
// LiveStatusBadge
// ---------------------------------------------------------------------------

function LiveStatusBadge() {
  const [status, setStatus] = useState<{ tone: StatusTone; label: string }>({
    tone: "neutral",
    label: "System Status",
  });

  useEffect(() => {
    if (typeof fetch !== "function") return;
    const controller = new AbortController();

    fetch("/api/status/health", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as HealthResponse;
        if (!json || !Array.isArray(json.services)) return;
        const overall = getOverallStatus(mapServicesToComponents(json));
        setStatus({
          tone: STATUS_LEVEL_TO_TONE[overall.level] ?? "neutral",
          label: overall.label,
        });
      })
      .catch(() => {
        // Non-fatal — keep neutral "System Status" link if probe fails or aborts.
      });

    return () => controller.abort();
  }, []);

  return (
    <Link
      href="/status"
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90",
        STATUS_TONE_BADGE[status.tone]
      )}
      aria-label={`View system status: ${status.label}`}
    >
      <span
        className={cn(
          "w-2 h-2 rounded-full shrink-0",
          STATUS_TONE_DOT[status.tone],
          status.tone === "ok" && "animate-pulse motion-reduce:animate-none"
        )}
        aria-hidden="true"
      />
      <span>{status.label}</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// NewsletterForm
// ---------------------------------------------------------------------------

type SubmitState = "idle" | "loading" | "success" | "error";

function validateEmail(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Please enter your email address.";
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Please enter a valid email address.";
  }
  return null;
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<SubmitState>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const inputId = useId();
  const helpId = useId();
  const statusId = useId();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "loading") return;

    const validationError = validateEmail(email);
    if (validationError) {
      setErrorMessage(validationError);
      setState("error");
      return;
    }

    const trimmedEmail = email.trim();
    setState("loading");
    setErrorMessage("");

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const data = (await res.json()) as { success?: boolean; error?: string };

      if (!res.ok || !data.success) {
        throw new Error(data.error ?? "Subscription failed. Please try again.");
      }

      setState("success");
      setEmail("");

      // Track successful signup via the RUM pipeline so submission volume
      // is visible in the performance dashboard without a third-party SDK.
      if (typeof window !== "undefined") {
        import("@/lib/rum")
          .then(({ recordRumEvent }) => {
            recordRumEvent(
              "newsletter_signup" as Parameters<typeof recordRumEvent>[0],
              1,
              window.location.pathname
            );
          })
          .catch(() => {
            // Non-fatal — analytics must never break the UI
          });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMessage(message);
      setState("error");
    }
  }

  if (state === "success") {
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium",
          STATUS_TONE_BADGE.ok
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>You&apos;re subscribed — expect updates in your inbox soon.</span>
        </div>
        <button
          type="button"
          onClick={() => setState("idle")}
          className="text-xs font-semibold underline underline-offset-4 hover:opacity-80 shrink-0"
        >
          Subscribe another
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-describedby={helpId} className="w-full">
      <label
        htmlFor={inputId}
        className="block text-sm font-medium text-foreground mb-1.5"
      >
        Email address
      </label>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <Input
          id={inputId}
          type="email"
          name="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (state === "error") {
              setState("idle");
              setErrorMessage("");
            }
          }}
          placeholder="you@company.com"
          required
          autoComplete="email"
          aria-describedby={`${helpId}${state === "error" ? ` ${statusId}` : ""}`}
          aria-invalid={state === "error" ? "true" : undefined}
          className="w-full flex-1 h-11 min-w-0"
          disabled={state === "loading"}
        />
        <Button
          type="submit"
          disabled={state === "loading"}
          aria-disabled={state === "loading"}
          className="w-full sm:w-auto h-11 px-5 shrink-0 font-semibold"
        >
          {state === "loading" ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
              <span>Subscribing…</span>
            </>
          ) : (
            <>
              <span>Subscribe</span>
              <ArrowRight className="w-4 h-4 ml-2" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      {/* Honeypot — hidden from real users, filled by bots */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        autoComplete="off"
      />

      <p id={helpId} className="mt-2 text-xs text-muted-foreground">
        Product updates and release notes only. No spam, unsubscribe any time.
      </p>

      {state === "error" && (
        <p
          id={statusId}
          role="alert"
          aria-live="assertive"
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </p>
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Footer
// ---------------------------------------------------------------------------

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      className="w-full border-t border-border bg-card/60 mt-auto overflow-x-clip"
    >
      <div className="container mx-auto px-4 sm:px-6 py-12 md:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-8 lg:gap-10">
          {/* Brand Col */}
          <div className="sm:col-span-3 lg:col-span-2 space-y-5 min-w-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center p-1 shrink-0">
                <Image
                  src="/logo.png"
                  alt=""
                  width={28}
                  height={28}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-xl font-bold text-foreground">BettaPay</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
              The next-generation non-custodial payment gateway for African merchants. Accept
              global stablecoin payments and settle directly to your local bank account in
              seconds. Built securely on the Stellar network.
            </p>
            <div className="flex flex-wrap items-center gap-1 text-muted-foreground">
              {SOCIAL_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg hover:bg-muted/70 hover:text-primary transition-colors"
                    aria-label={item.label}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Link Columns */}
          {FOOTER_SECTIONS.map((section) => (
            <div key={section.title} className="min-w-0">
              <h3 className="text-sm font-semibold tracking-tight text-foreground mb-3.5">
                {section.title}
              </h3>
              <ul className="space-y-2.5">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex items-center py-0.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Newsletter */}
        <div className="mt-10 pt-8 border-t border-border flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="max-w-md">
            <h2 className="text-base font-semibold text-foreground mb-1">
              Stay in the loop
            </h2>
            <p className="text-sm text-muted-foreground">
              Get notified about new features, integrations, and platform updates.
            </p>
          </div>
          <div className="w-full lg:max-w-md min-w-0">
            <NewsletterForm />
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <p className="text-sm text-muted-foreground">
            &copy; {currentYear} BettaPay Inc. All rights reserved.
          </p>
          <div className="flex items-center justify-center sm:justify-end">
            <LiveStatusBadge />
          </div>
        </div>
      </div>
    </footer>
  );
}
