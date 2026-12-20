"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Progress } from "@/components/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { ErrorDisplay, CurrencyDisplay, EmptyState } from "@/components/shared";
import { CreditCard, Copy, ExternalLink, ArrowRight } from "lucide-react";
import { usePayments } from "@/lib/api/hooks";
import { useNotify } from "@/lib/hooks/useNotify";

const MAX_LINKS = 5;

/**
 * Conversion rate as a 0–100 percentage. Returns `null` when there is no click
 * data, so the UI can show "No data" instead of a misleading 0%. Values are
 * clamped because `converted` can briefly exceed `clicks` while analytics
 * counters settle.
 */
export function getConversionRate(clicks: number, converted: number): number | null {
  if (!Number.isFinite(clicks) || clicks <= 0) return null;
  const safeConverted = Number.isFinite(converted) ? Math.max(0, converted) : 0;
  return Math.min(100, (safeConverted / clicks) * 100);
}

function rateVariant(rate: number | null): "success" | "warning" | "default" {
  if (rate === null) return "default";
  if (rate >= 50) return "success";
  if (rate >= 20) return "default";
  return "warning";
}

export function PaymentLinkPerformance() {
  const { data: payments, isLoading, error, refetch } = usePayments();
  const notify = useNotify();
  const router = useRouter();

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify.success("Copied to clipboard");
    } catch {
      notify.error("Failed to copy link");
    }
  };

  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
  const displayLinks = payments.slice(0, MAX_LINKS);

  return (
    <Card className="lg:col-span-4 border border-border bg-card shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base font-semibold text-foreground">
              Payment Link Performance
            </CardTitle>
            {!isLoading && !error && displayLinks.length > 0 && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                Top {displayLinks.length} links by recent activity
              </p>
            )}
          </div>
          <Link href="/payments">
            <Button
              variant="ghost"
              className="text-xs text-primary hover:text-primary hover:bg-primary/10 min-h-[44px] px-2 rounded-lg font-semibold"
            >
              Manage <ArrowRight className="w-3 h-3 ml-0.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading payment links">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[76px] bg-muted animate-pulse rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div className="py-6">
            <ErrorDisplay message={error} onRetry={refetch} />
          </div>
        ) : displayLinks.length === 0 ? (
          <EmptyState
            variant="card"
            size="compact"
            icon={CreditCard}
            title="No payment links yet"
            description="Create your first payment link to start accepting payments"
            action={{
              label: "Create Payment Link",
              onClick: () => router.push("/payments"),
            }}
          />
        ) : (
            <ul className="space-y-2" aria-label="Top payment links">
              {displayLinks.map((link) => {
                const linkUrl = `${baseUrl}/pay/${link.id}`;
                const clicks = link.clicks ?? 0;
                const converted = link.converted ?? 0;
                const rate = getConversionRate(clicks, converted);
                const name = link.source ?? "Payment Link";

                return (
                  <li key={link.id}>
                    <Link
                      href={`/payments/${link.id}`}
                      className="group grid grid-cols-[auto_minmax(0,1fr)_auto] sm:grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 sm:gap-4 rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/15">
                        <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{name}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">{linkUrl}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <Progress
                            size="sm"
                            value={rate ?? 0}
                            variant={rateVariant(rate)}
                            label={`Conversion rate for ${name}`}
                            className="flex-1"
                          />
                          <span className="w-14 text-right text-xs font-semibold tabular-nums text-foreground">
                            {rate === null ? (
                              <span className="font-medium text-muted-foreground">No data</span>
                            ) : (
                              `${rate.toFixed(0)}%`
                            )}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                          {converted.toLocaleString()} / {clicks.toLocaleString()} clicks converted
                        </p>
                      </div>
                      <div className="w-24 text-right text-sm font-bold tabular-nums text-foreground">
                        <CurrencyDisplay amount={link.amountUsdc} currency="USDC" />
                      </div>
                      <div className="hidden sm:flex gap-1 opacity-100 sm:opacity-0 transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Copy payment link for ${name}`}
                          className="min-h-[44px] min-w-[44px] rounded-lg focus-visible:opacity-100"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            void handleCopy(linkUrl);
                          }}
                        >
                          <Copy className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Open payment link for ${name}`}
                          className="min-h-[44px] min-w-[44px] rounded-lg"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            window.open(linkUrl, "_blank", "noopener,noreferrer");
                          }}
                        >
                          <ExternalLink className="w-3 h-3 text-muted-foreground" aria-hidden="true" />
                        </Button>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
        )}
      </CardContent>
    </Card>
  );
}
