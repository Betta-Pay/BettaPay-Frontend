import Image from "next/image";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { ROUTES } from "@/lib/navigation/routes";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-background">
      {/* Subtle ambient backdrop & background pattern */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] opacity-50 [background-size:24px_24px]" />
      </div>

      {/* Topbar with BettaPay wordmark and theme/language controls */}
      <header className="relative z-10 w-full border-b border-border/70 bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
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

          <div className="flex items-center gap-2 sm:gap-2.5">
            <LanguageSelector />
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Centered auth card container */}
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12"
      >
        <div className="mx-auto w-full max-w-[464px] space-y-5">
          <p className="text-center text-xs font-medium tracking-wide text-muted-foreground">
            Stellar-powered merchant payments
          </p>

          <Card className="w-full gap-0 rounded-2xl border-border bg-card/95 py-0 shadow-card backdrop-blur-sm">
            <CardContent className="p-5 sm:p-8">{children}</CardContent>
          </Card>

          <p className="px-2 text-center text-xs leading-relaxed text-muted-foreground">
            By signing in, you agree to our{" "}
            <Link
              href="/terms"
              className="rounded font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="rounded font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
