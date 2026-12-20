import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/lib/navigation/routes';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Globe,
  Link2,
  Lock,
  QrCode,
  Share2,
  ShieldCheck,
  Sparkles,
  Wallet,
  Zap,
} from 'lucide-react';

export const metadata: Metadata = {
  title: 'Payment Links | BettaPay',
  description:
    'Create hosted payment links and QR codes to accept USDC and other Stellar assets instantly — no code required.',
  openGraph: {
    title: 'Payment Links — BettaPay',
    description:
      'Turn any amount into a shareable checkout link. Accept stablecoin payments globally and settle on Stellar in seconds.',
    type: 'website',
    siteName: 'BettaPay',
  },
};

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Link2,
    title: 'Create your link',
    description:
      'Set a fixed amount or let customers choose what to pay, pick a currency, and add an optional note or expiry date.',
  },
  {
    step: '02',
    icon: Share2,
    title: 'Share it anywhere',
    description:
      'Send the link by email, chat, or social media — or display its built-in QR code for in-person payments.',
  },
  {
    step: '03',
    icon: Wallet,
    title: 'Get paid instantly',
    description:
      'Customers pay in USDC from their Stellar wallet. Funds settle on-chain in seconds and appear in your dashboard.',
  },
] as const;

const FEATURES = [
  {
    icon: CreditCard,
    title: 'Hosted USDC checkout',
    description:
      'Every link opens a polished, mobile-friendly checkout page with a live quote and one-click wallet payment.',
  },
  {
    icon: QrCode,
    title: 'QR codes built in',
    description:
      'Download or print a QR code for every link so customers can scan and pay in person.',
  },
  {
    icon: Coins,
    title: 'Fixed or open amounts',
    description:
      'Charge an exact price or accept flexible contributions, with support for multiple accepted assets.',
  },
  {
    icon: Globe,
    title: 'Global by default',
    description:
      'Accept payments from customers anywhere in the world without the delays of cross-border banking.',
  },
  {
    icon: BarChart3,
    title: 'Link analytics',
    description:
      'Track clicks, unique payers, conversion, and revenue for every link from a single dashboard.',
  },
  {
    icon: Lock,
    title: 'Non-custodial & secure',
    description:
      'Payments move directly on the Stellar network. You keep control of your funds and settlement wallet.',
  },
] as const;

const LINK_DETAILS = [
  'Fixed prices or customer-entered amounts',
  'Optional expiry dates and post-payment redirects',
  'Instant confirmations and shareable receipts',
  'Exportable payment history for reconciliation',
] as const;

export default function PaymentLinksPage() {
  return (
    <div className="min-h-screen bg-card text-foreground flex flex-col">
      <Header />

      <main
        id="main-content"
        tabIndex={-1}
        aria-labelledby="payment-links-hero-heading"
        className="flex-1"
      >
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-border bg-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-b from-muted/50 via-background to-background"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 -z-10 h-96 w-96 rounded-full bg-primary/10 blur-3xl"
          />

          <div className="container mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:gap-16 lg:py-24">
            <div className="text-center lg:text-left">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">
                <Link2 className="h-4 w-4" aria-hidden="true" />
                Payment Links
              </div>

              <h1
                id="payment-links-hero-heading"
                className="text-4xl font-extrabold leading-tight tracking-tight text-foreground sm:text-5xl lg:text-6xl"
              >
                Share a link.
                <br />
                Get paid in <span className="text-primary">stablecoins.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg lg:mx-0">
                Turn any payment into a hosted checkout page you can share in
                seconds. Customers pay with USDC on Stellar — no code, no
                invoices, no waiting for wires to clear.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row lg:justify-start">
                <Link href={ROUTES.LOGIN} className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-12 w-full rounded-xl border-border bg-card px-7 text-base font-semibold text-foreground hover:bg-muted sm:w-auto"
                  >
                    Sign In
                  </Button>
                </Link>
                <Link href="/payments" className="w-full sm:w-auto">
                  <Button
                    size="lg"
                    className="h-12 w-full rounded-xl bg-primary px-7 text-base font-semibold text-primary-foreground shadow-button hover:bg-primary/90 sm:w-auto"
                  >
                    Create Payment Link
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>

              <ul className="mt-8 flex flex-col items-center gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-6 lg:justify-start">
                {['No code required', 'Settles on Stellar', 'Live in under a minute'].map(
                  (item) => (
                    <li key={item} className="inline-flex items-center gap-2">
                      <CheckCircle2
                        className="h-4 w-4 text-primary"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>

            {/* Product preview */}
            <div
              className="relative mx-auto w-full max-w-md lg:max-w-none"
              role="img"
              aria-label="Preview of a hosted BettaPay payment link checkout showing a 250 USDC design retainer payment"
            >
              <div
                aria-hidden="true"
                className="absolute -inset-4 rounded-[2rem] bg-primary/10 blur-2xl"
              />

              <div className="relative overflow-hidden rounded-2xl border border-border bg-background shadow-surface-xl">
                {/* Browser chrome */}
                <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-4 py-3">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="h-2.5 w-2.5 rounded-full bg-destructive/40" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/60" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/50" />
                  </div>
                  <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">
                    <Lock className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate font-mono">
                      bettapay.app/pay/design-retainer
                    </span>
                  </div>
                </div>

                {/* Checkout preview */}
                <div className="space-y-5 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-sm font-bold text-primary">
                        BS
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Beta Studio
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Payment request
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-status-ok-border bg-status-ok-bg px-2.5 py-1 text-[11px] font-semibold text-status-ok">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-status-ok"
                        aria-hidden="true"
                      />
                      Active link
                    </span>
                  </div>

                  <div className="rounded-xl border border-border bg-card p-4">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Brand design retainer
                    </p>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold tracking-tight text-foreground">
                        250.00
                      </span>
                      <span className="text-sm font-semibold text-primary">USDC</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      ≈ ₦390,000.00 NGN · Rate locked for 60 seconds
                    </p>
                  </div>

                  <div className="flex items-center gap-4 rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-border bg-card">
                      <QrCode
                        className="h-10 w-10 text-foreground"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        Scan to pay
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Open in Freighter or scan with your phone to pay this
                        link instantly.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                    Pay with Stellar wallet
                  </div>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Secured by BettaPay · Powered by Stellar
                  </div>
                </div>
              </div>

              {/* Floating confirmation chip */}
              <div className="absolute -bottom-4 -left-3 hidden items-center gap-2 rounded-xl border border-status-ok-border bg-card px-3 py-2 shadow-lg sm:flex">
                <CheckCircle2
                  className="h-4 w-4 text-status-ok"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Payment received
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    +250.00 USDC · settled
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          aria-labelledby="payment-links-how-heading"
          className="border-b border-border bg-background px-6 py-16 md:py-20"
        >
          <div className="container mx-auto max-w-6xl">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                How it works
              </div>
              <h2
                id="payment-links-how-heading"
                className="text-3xl font-bold tracking-tight text-foreground md:text-4xl"
              >
                From link to settled payment in three steps
              </h2>
              <p className="mt-4 text-base text-muted-foreground">
                Everything between creating a link and receiving funds is
                handled for you.
              </p>
            </div>

            <ol className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.step}
                    className="relative rounded-2xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-primary/50"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-bold tracking-widest text-muted-foreground">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-foreground">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Feature grid */}
        <section
          aria-labelledby="payment-links-features-heading"
          className="border-b border-border bg-muted/30 px-6 py-16 md:py-20"
        >
          <div className="container mx-auto max-w-6xl">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                Built for modern merchants
              </div>
              <h2
                id="payment-links-features-heading"
                className="text-3xl font-bold tracking-tight text-foreground md:text-4xl"
              >
                Everything you need to get paid online
              </h2>
              <p className="mt-4 text-base text-muted-foreground">
                Simple on the surface, powerful underneath — Payment Links
                connect directly to your BettaPay dashboard and settlement flow.
              </p>
            </div>

            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li
                    key={feature.title}
                    className="rounded-2xl border border-border bg-card p-6 shadow-sm"
                  >
                    <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-foreground">
                      {feature.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Product overview */}
        <section
          aria-labelledby="payment-links-details-heading"
          className="bg-background px-6 py-16 md:py-20"
        >
          <div className="container mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                More than a link
              </div>
              <h2
                id="payment-links-details-heading"
                className="text-3xl font-bold tracking-tight text-foreground md:text-4xl"
              >
                One link, every payment detail handled
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                Create once and reuse the link as many times as you like. Track
                performance, manage expiry, and keep a full record of every
                payment without leaving your dashboard.
              </p>

              <ul className="mt-8 space-y-4">
                {LINK_DETAILS.map((detail) => (
                  <li key={detail} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <span className="text-sm leading-relaxed text-foreground">
                      {detail}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <Link
                  href="/guides/first-payment"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                >
                  Read the first-payment guide
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            {/* Mini dashboard preview */}
            <div
              className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6"
              role="img"
              aria-label="Preview of the payment links dashboard listing active links and their revenue"
            >
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Payment Links
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Manage and track your links
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  New link
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: 'Consulting Retainer',
                    amount: '450.00 USDC',
                    meta: '24 clicks · 8 payers',
                  },
                  {
                    label: 'E-commerce Checkout',
                    amount: '45.50 USDC',
                    meta: '112 clicks · 47 payers',
                  },
                  {
                    label: 'Donation Campaign',
                    amount: 'Open amount',
                    meta: '58 clicks · 19 payers',
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center gap-3 rounded-xl border border-border bg-background p-3"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {row.label}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {row.meta}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs font-bold text-foreground">
                        {row.amount}
                      </p>
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-status-ok-border bg-status-ok-bg px-2 py-0.5 text-[10px] font-semibold text-status-ok">
                        Active
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section
          aria-labelledby="payment-links-cta-heading"
          className="border-t border-border bg-gradient-to-r from-primary/10 via-primary/5 to-transparent px-6 py-16 md:py-20"
        >
          <div className="mx-auto max-w-3xl space-y-6 text-center">
            <h2
              id="payment-links-cta-heading"
              className="text-3xl font-extrabold tracking-tight text-foreground md:text-4xl"
            >
              Ready to start accepting payments?
            </h2>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground md:text-base">
              Sign in to your BettaPay dashboard and create your first payment
              link in under a minute.
            </p>
            <div className="flex flex-col items-center justify-center gap-3 pt-2 sm:flex-row">
              <Link href="/payments" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  className="h-12 w-full rounded-xl bg-primary px-8 text-base font-semibold text-primary-foreground shadow-button hover:bg-primary/90 sm:w-auto"
                >
                  Open Payments Dashboard
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/guides/first-payment" className="w-full sm:w-auto">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 w-full rounded-xl border-border bg-card px-6 text-base font-semibold text-foreground hover:bg-muted sm:w-auto"
                >
                  Read the guide
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
