"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Ban,
  Check,
  CloudOff,
  Copy,
  ExternalLink,
  Mail,
  RefreshCw,
  TimerOff,
  Unlink,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Why the payment link could not be shown. */
export type InvalidLinkReason = "not-found" | "expired" | "disabled" | "error";

interface ReasonConfig {
  icon: LucideIcon;
  badgeLabel: string;
  badgeVariant: "neutral" | "warning" | "destructive";
  accentBarClass: string;
  haloClass: string;
  iconBoxClass: string;
  title: string;
  description: string;
  guidance: string;
}

const REASON_CONFIG: Record<InvalidLinkReason, ReasonConfig> = {
  "not-found": {
    icon: Unlink,
    badgeLabel: "Link Not Found",
    badgeVariant: "neutral",
    accentBarClass: "bg-status-neutral",
    haloClass: "border-status-neutral-border bg-card",
    iconBoxClass: "border-status-neutral-border bg-status-neutral-bg text-status-neutral",
    title: "This payment link is no longer valid",
    description:
      "This link doesn't exist or was revoked by the merchant. Double-check the link you were sent, or ask the merchant for a new one.",
    guidance:
      "Verify the URL matches what the merchant shared, or request a fresh checkout link.",
  },
  expired: {
    icon: TimerOff,
    badgeLabel: "Link Expired",
    badgeVariant: "warning",
    accentBarClass: "bg-status-warn",
    haloClass: "border-status-warn-border bg-card",
    iconBoxClass: "border-status-warn-border bg-status-warn-bg text-status-warn",
    title: "This payment link has expired",
    description:
      "This payment request is no longer open for payment. Please ask the merchant to issue a new link.",
    guidance:
      "For your security, expired links cannot be reopened. Contact the merchant for an updated link.",
  },
  disabled: {
    icon: Ban,
    badgeLabel: "Link Disabled",
    badgeVariant: "destructive",
    accentBarClass: "bg-status-down",
    haloClass: "border-status-down-border bg-card",
    iconBoxClass: "border-status-down-border bg-status-down-bg text-status-down",
    title: "This payment link has been disabled",
    description:
      "The merchant has paused or deactivated this payment link. Reach out to the merchant to confirm if payment is still needed.",
    guidance:
      "No funds were charged. Ask the merchant to re-enable this link or send an alternative.",
  },
  error: {
    icon: CloudOff,
    badgeLabel: "Connection Issue",
    badgeVariant: "destructive",
    accentBarClass: "bg-status-down",
    haloClass: "border-status-down-border bg-card",
    iconBoxClass: "border-status-down-border bg-status-down-bg text-status-down",
    title: "We couldn't load this payment link",
    description:
      "Something went wrong while contacting the payment service. Check your connection and try again.",
    guidance:
      "This is usually temporary. Retry below or contact support if the problem persists.",
  },
};

function sanitizeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeEmail(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return null;
  return trimmed;
}

export interface InvalidPaymentLinkStateProps {
  reason: InvalidLinkReason;
  /** The unresolved link id, shown as a support reference when available. */
  linkId?: string;
  /** Optional merchant details used for the direct contact fallback. */
  merchantName?: string;
  merchantEmail?: string;
  merchantContactUrl?: string;
  /**
   * Called when the user retries after a transient failure. When provided
   * (reason === "error"), it becomes the primary action; otherwise the only
   * action sends the visitor back to the homepage.
   */
  onRetry?: () => void;
  /** Disables the retry button while a retry request is in flight. */
  isRetrying?: boolean;
}

/**
 * Branded empty state for payment links that cannot be fulfilled.
 *
 * Rendered instead of the payment form so an invalid, disabled, or expired link
 * never surfaces a raw 404 or an unhandled exception (issue #741).
 */
export function InvalidPaymentLinkState({
  reason,
  linkId,
  merchantName,
  merchantEmail,
  merchantContactUrl,
  onRetry,
  isRetrying = false,
}: InvalidPaymentLinkStateProps) {
  const router = useRouter();
  const [copiedRef, setCopiedRef] = useState(false);

  const config = REASON_CONFIG[reason] ?? REASON_CONFIG["not-found"];
  const { icon: Icon, title, description } = config;

  const safeEmail = sanitizeEmail(merchantEmail);
  const safeContactUrl = sanitizeHttpUrl(merchantContactUrl);
  const goHome = () => router.push("/");

  const handleCopyReference = () => {
    if (!linkId) return;
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(linkId).then(() => {
        setCopiedRef(true);
        setTimeout(() => setCopiedRef(false), 2000);
      });
    }
  };

  const illustration = (
    <div className="relative flex flex-col items-center">
      <div
        className={cn(
          "flex h-20 w-20 items-center justify-center rounded-3xl border shadow-xs",
          config.haloClass,
        )}
      >
        <div
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl border",
            config.iconBoxClass,
          )}
        >
          <Icon className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full overflow-hidden rounded-2xl border border-border bg-card shadow-card"
      data-testid="invalid-link-state"
    >
      <div className={cn("h-1.5 w-full", config.accentBarClass)} aria-hidden="true" />

      <div className="p-6 sm:p-8">
        {/* BettaPay brand mark — keeps the failure state on-brand */}
        <div className="mb-4 flex flex-col items-center gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-primary/25 bg-primary/10">
              <Image
                src="/logo.png"
                alt="BettaPay logo"
                width={40}
                height={40}
                priority={true}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="font-heading text-base font-bold text-foreground">
              BettaPay
            </p>
          </div>
          <Badge variant={config.badgeVariant}>{config.badgeLabel}</Badge>
        </div>

        <EmptyState
          icon={Icon}
          illustration={illustration}
          title={title}
          description={description}
          className="py-4 sm:py-6"
          action={
            onRetry
              ? {
                  label: isRetrying ? "Retrying..." : "Try again",
                  onClick: onRetry,
                  icon: RefreshCw,
                  disabled: isRetrying,
                }
              : { label: "Go to homepage", onClick: goHome }
          }
          secondaryAction={
            onRetry
              ? { label: "Go to homepage", onClick: goHome }
              : undefined
          }
        />

        {/* Merchant contact fallback & helpful guidance */}
        <div className="mt-4 rounded-xl border border-border bg-muted/40 p-4 text-left">
          <p className="text-xs font-semibold text-foreground">
            {merchantName ? `Contact ${merchantName}` : "Need help with this payment?"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {config.guidance}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {safeEmail ? (
              <a
                href={`mailto:${encodeURIComponent(safeEmail)}?subject=${encodeURIComponent(
                  linkId ? `Payment link inquiry (${linkId})` : "Payment link inquiry",
                )}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Email {merchantName ?? "merchant"}</span>
              </a>
            ) : safeContactUrl ? (
              <a
                href={safeContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Contact {merchantName ?? "merchant"}</span>
              </a>
            ) : null}

            <Link
              href="/contact"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Contact BettaPay Support</span>
            </Link>
          </div>
        </div>

        {linkId ? (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
            <p className="min-w-0 text-xs text-muted-foreground">
              Reference:{" "}
              <span className="font-mono break-all text-foreground">{linkId}</span>
            </p>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={handleCopyReference}
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
              aria-label="Copy link reference"
            >
              {copiedRef ? (
                <Check className="h-3.5 w-3.5 text-status-ok" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </Button>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}
