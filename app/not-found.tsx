import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { getSessionFromCookies } from "@/lib/auth/session";
import { getDefaultRoute } from "@/lib/utils";
import { ROUTES } from "@/lib/navigation/routes";
import {
  ArrowRight,
  BookOpen,
  Home,
  LayoutDashboard,
  LifeBuoy,
  SearchX,
} from "lucide-react";

export default function NotFound() {
  const { isAuthenticated, role } = getSessionFromCookies(cookies());
  const isAdmin = isAuthenticated && role === "admin";
  const dashboardHref = isAuthenticated ? getDefaultRoute(role) : ROUTES.DASHBOARD;
  const primaryHref = isAuthenticated ? dashboardHref : ROUTES.HOME;
  const primaryLabel = isAuthenticated ? "Return to Dashboard" : "Return to Home";
  const PrimaryIcon = isAuthenticated ? LayoutDashboard : Home;

  const description = isAdmin
    ? "This route doesn’t exist or may have moved. Head back to the admin overview or jump to one of the recovery links below."
    : isAuthenticated
      ? "The page you’re looking for doesn’t exist or has moved. Return to your dashboard to continue where you left off."
      : "Sorry, we couldn’t find the page you were looking for. It may have been removed, renamed, or the URL may be incorrect.";

  const recoveryLinks = [
    {
      href: ROUTES.HOME,
      label: "Home",
      hint: "BettaPay overview",
      icon: Home,
    },
    {
      href: dashboardHref,
      label: isAdmin ? "Admin Overview" : "Dashboard",
      hint: isAdmin
        ? "Platform controls"
        : isAuthenticated
          ? "Payments & links"
          : "Sign in to workspace",
      icon: LayoutDashboard,
    },
    {
      href: "/docs",
      label: "Docs",
      hint: "Guides & API specs",
      icon: BookOpen,
    },
  ];

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      {/* Subtle ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl dark:bg-primary/5" />
        <div className="absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] opacity-45 [background-size:24px_24px]" />
      </div>

      <header className="relative z-10 border-b border-border bg-background/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4">
          <Link
            href={ROUTES.HOME}
            className="inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
            <span className="font-heading text-base font-semibold tracking-tight text-foreground">
              BettaPay
            </span>
          </Link>

          <nav
            aria-label="Recovery navigation"
            className="hidden items-center gap-1 sm:flex"
          >
            <Link
              href="/docs"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Docs
            </Link>
            <Link
              href="/contact"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Support
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-14"
      >
        <Card className="w-full max-w-xl gap-0 rounded-2xl border-border bg-card/95 py-0 shadow-card backdrop-blur-sm">
          <CardContent className="p-6 text-center sm:p-10">
            <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-xs ring-4 ring-primary/5">
              <SearchX aria-hidden="true" className="size-8" />
            </div>

            <p className="mb-3 inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-amber-800 dark:text-primary">
              Error 404
            </p>

            <h1 className="font-heading mb-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Page not found
            </h1>

            <p className="mx-auto mb-7 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              {description}
            </p>

            <div className="flex w-full flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href={primaryHref}
                className={buttonVariants({
                  size: "lg",
                  className: "w-full sm:w-auto",
                })}
              >
                <PrimaryIcon aria-hidden="true" className="size-4" />
                {primaryLabel}
              </Link>
              <Link
                href={isAuthenticated ? ROUTES.HOME : "/contact"}
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "w-full sm:w-auto",
                })}
              >
                {isAuthenticated ? (
                  <>
                    <Home aria-hidden="true" className="size-4" />
                    Return to Home
                  </>
                ) : (
                  <>
                    <LifeBuoy aria-hidden="true" className="size-4" />
                    Contact Support
                  </>
                )}
              </Link>
            </div>

            <div className="mt-8 border-t border-border pt-6 text-left">
              <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:text-left">
                Quick recovery
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {recoveryLinks.map((item) => {
                  const ItemIcon = item.icon;
                  return (
                    <Link
                      key={item.href + item.label}
                      href={item.href}
                      className="group flex min-h-[56px] items-center justify-between gap-2.5 rounded-xl border border-border bg-background/70 p-3 transition-colors hover:border-primary/40 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
                          <ItemIcon aria-hidden="true" className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {item.label}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {item.hint}
                          </span>
                        </span>
                      </div>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground sm:hidden"
                      />
                    </Link>
                  );
                })}
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col items-center justify-between gap-2 px-6 py-4 text-xs text-muted-foreground sm:flex-row sm:px-10">
            <span>Need help finding a specific page or link?</span>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card rounded"
            >
              <LifeBuoy aria-hidden="true" className="size-3.5" />
              Contact Support
            </Link>
          </CardFooter>
        </Card>
      </main>

      <footer className="relative z-10 border-t border-border bg-background/80 px-4 py-5 text-center text-xs text-muted-foreground">
        <div className="mb-1.5 flex items-center justify-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/10 p-0.5">
            <Image
              src="/logo.png"
              alt="BettaPay Logo"
              width={16}
              height={16}
              className="h-full w-full object-contain"
            />
          </div>
          <span className="font-semibold text-foreground">BettaPay</span>
        </div>
        <p>
          &copy; 2026 BettaPay Inc. Built on Stellar &middot; Non-custodial payments
        </p>
      </footer>
    </div>
  );
}
