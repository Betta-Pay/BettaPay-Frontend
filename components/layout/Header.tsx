"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanguageSelector } from "@/components/i18n/LanguageSelector";
import { useAppTranslation } from "@/lib/i18n/useAppTranslation";
import { stripLocalePrefix } from "@/lib/i18n/locales";
import { ROUTES } from "@/lib/navigation/routes";
import { cn } from "@/lib/utils";
import { useHeaderAuth } from "./HeaderAuthContext";

interface NavItem {
  href: string;
  labelKey: "navigation.features" | "navigation.developers" | "navigation.company";
  isActive: (pathname: string, hash: string) => boolean;
}

const MARKETING_NAV_LINKS: readonly NavItem[] = [
  {
    href: "/#features",
    labelKey: "navigation.features",
    isActive: (pathname, hash) => pathname === "/" && hash === "#features",
  },
  {
    href: "/docs",
    labelKey: "navigation.developers",
    isActive: (pathname) =>
      pathname === "/docs" ||
      pathname.startsWith("/docs/") ||
      pathname === "/guides" ||
      pathname.startsWith("/guides/") ||
      pathname === "/sdks" ||
      pathname.startsWith("/sdks/"),
  },
  {
    href: "/about",
    labelKey: "navigation.company",
    isActive: (pathname) =>
      pathname === "/about" ||
      pathname.startsWith("/about/") ||
      pathname === "/pricing" ||
      pathname === "/contact",
  },
];

export default function Header() {
  const { t } = useAppTranslation();
  const rawPathname = usePathname();
  const pathname = rawPathname ? stripLocalePrefix(rawPathname) : "";
  const [activeHash, setActiveHash] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  // Supplied by app/(marketing)/layout.tsx from request cookies, so it is
  // already correct during SSR — no logged-out flash before hydration.
  const { isAuthenticated, role } = useHeaderAuth();
  const dashboardHref = role === "admin" ? ROUTES.OVERVIEW : ROUTES.DASHBOARD;

  const closeMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    const syncHash = () => {
      setActiveHash(window.location.hash || "");
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [pathname]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      document.body.style.overflow = "";
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        menuButtonRef.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsMobileMenuOpen(false);
        return;
      }

      if (e.key === "Tab" && drawerRef.current) {
        const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  return (
    <>
      <header className="w-full border-b border-border bg-card/85 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 sm:px-6 flex items-center justify-between gap-2 h-16">
          <Link
            href={ROUTES.HOME}
            className="flex items-center gap-2.5 shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center p-1">
              <Image
                src="/logo.png"
                alt="BettaPay Logo"
                width={24}
                height={24}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="text-lg font-bold tracking-tight text-foreground">
              BettaPay
            </span>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1 text-sm"
            aria-label="Main navigation"
          >
            {MARKETING_NAV_LINKS.map((item) => {
              const active = item.isActive(pathname, activeHash);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    if (item.href === "/#features") {
                      setActiveHash("#features");
                    }
                  }}
                  className={cn(
                    "relative inline-flex items-center px-3 py-2 rounded-lg transition-colors",
                    active
                      ? "text-foreground font-semibold bg-primary/10"
                      : "text-muted-foreground font-medium hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <span>{t(item.labelKey)}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 bottom-0.5 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <LanguageSelector />

            <div className="hidden md:flex items-center gap-2">
              {isAuthenticated ? (
                <Link href={dashboardHref}>
                  <Button className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-button">
                    {t("navigation.dashboard")}
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href={ROUTES.LOGIN}>
                    <Button
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground font-medium"
                    >
                      {t("navigation.login")}
                    </Button>
                  </Link>
                  <Link href={ROUTES.REGISTER}>
                    <Button className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-button">
                      {t("navigation.getStarted")}
                    </Button>
                  </Link>
                </>
              )}
            </div>

            {/* Mobile menu trigger */}
            <Button
              ref={menuButtonRef}
              variant="ghost"
              size="icon"
              className="md:hidden text-muted-foreground hover:text-foreground min-h-[44px] min-w-[44px]"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-nav"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile navigation drawer rendered outside sticky backdrop-blur header */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="fixed inset-0 bg-background/80 backdrop-blur-sm"
            onClick={closeMobileMenu}
            aria-hidden="true"
          />

          <div
            ref={drawerRef}
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-y-0 right-0 z-10 w-full max-w-xs border-l border-border bg-card shadow-surface-xl flex flex-col"
          >
            <div className="flex items-center justify-between px-4 h-16 border-b border-border shrink-0">
              <Link
                href={ROUTES.HOME}
                onClick={closeMobileMenu}
                className="flex items-center gap-2.5"
              >
                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center p-1">
                  <Image
                    src="/logo.png"
                    alt=""
                    width={24}
                    height={24}
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-lg font-bold tracking-tight text-foreground">
                  BettaPay
                </span>
              </Link>

              <Button
                ref={closeButtonRef}
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground min-h-[44px] min-w-[44px]"
                onClick={closeMobileMenu}
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </Button>
            </div>

            <nav
              className="flex-1 overflow-y-auto px-4 py-5 flex flex-col gap-1.5"
              aria-label="Mobile navigation"
            >
              {MARKETING_NAV_LINKS.map((item) => {
                const active = item.isActive(pathname, activeHash);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      if (item.href === "/#features") {
                        setActiveHash("#features");
                      }
                      closeMobileMenu();
                    }}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3.5 py-3 text-base font-medium min-h-[44px] transition-colors",
                      active
                        ? "bg-primary/10 text-foreground font-semibold border border-primary/25"
                        : "text-muted-foreground hover:bg-muted/60 hover:text-foreground border border-transparent"
                    )}
                  >
                    <span>{t(item.labelKey)}</span>
                    {active && (
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full bg-primary"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-border bg-muted/20 flex flex-col gap-2.5 shrink-0">
              {isAuthenticated ? (
                <Link
                  href={dashboardHref}
                  onClick={closeMobileMenu}
                  className="block w-full"
                >
                  <Button className="w-full min-h-[44px] bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-button">
                    {t("navigation.dashboard")}
                  </Button>
                </Link>
              ) : (
                <>
                  <Link
                    href={ROUTES.LOGIN}
                    onClick={closeMobileMenu}
                    className="block w-full"
                  >
                    <Button
                      variant="outline"
                      className="w-full min-h-[44px] text-foreground font-medium"
                    >
                      {t("navigation.login")}
                    </Button>
                  </Link>
                  <Link
                    href={ROUTES.REGISTER}
                    onClick={closeMobileMenu}
                    className="block w-full"
                  >
                    <Button className="w-full min-h-[44px] bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-button">
                      {t("navigation.getStarted")}
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
