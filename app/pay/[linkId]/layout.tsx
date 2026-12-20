import type { Metadata } from "next";
import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { ROUTES } from "@/lib/navigation/routes";
import { createPaymentLinkMetadata } from "@/lib/metadata";

type PaymentLinkMetadataProps = {
  params: { linkId: string } | Promise<{ linkId: string }>;
};

export async function generateMetadata({ params }: PaymentLinkMetadataProps): Promise<Metadata> {
  const { linkId } = await params;

  return createPaymentLinkMetadata(linkId);
}

export default function PaymentLinkLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground">
      {/* Subtle ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] opacity-45 [background-size:24px_24px]" />
      </div>

      {/* High-trust public checkout topbar */}
      <header className="relative z-10 w-full border-b border-border/70 bg-background/85 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href={ROUTES.HOME}
            className="group inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 p-1">
              <Image
                src="/logo.png"
                alt="BettaPay Logo"
                width={24}
                height={24}
                className="h-full w-full object-contain"
              />
            </div>
            <span className="font-heading text-lg font-bold tracking-tight text-foreground transition-colors group-hover:text-primary">
              BettaPay
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-status-ok-border bg-status-ok-bg px-2.5 py-1 text-xs font-medium text-status-ok sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Non-custodial checkout</span>
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-3 py-6 sm:px-6 sm:py-10"
      >
        {children}
      </main>
    </div>
  );
}
