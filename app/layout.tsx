import type { Metadata } from "next";
import { cookies } from "next/headers";
import { DM_Sans, Fraunces } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui";
import { ConditionalAppProviders } from "@/components/providers/ConditionalAppProviders";
import "./globals.css";
import { cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/config";
import { getLocaleDirection, isSupportedLocale } from "@/lib/i18n/locales";
import { GoogleOAuthProvider } from '@react-oauth/google';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { TranslationCoveragePanel } from '@/components/i18n/TranslationCoveragePanel';
import RouteProgress from "@/components/layout/RouteProgress";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  DEFAULT_TITLE,
} from "@/lib/metadata";





const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: "BettaPay",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: "BettaPay",
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary",
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The active locale is persisted in localStorage (client-only), so
  // `I18nProvider`/`LanguageSelector` re-sync `dir` after mount / on change;
  // `suppressHydrationWarning` covers the SSR->client transition for RTL.
  // CSRF cookie is now seeded in `middleware.ts` via `ensureCsrfCookieInMiddleware`
  // (using NextResponse.cookies.set, which is allowed in middleware). The
  // previous `await ensureCsrfCookie()` call here triggered
  // `Cookies can only be modified in a Server Action or Route Handler` in
  // Next 14.2+ when called from a Server Component layout.
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || undefined;
  // Guard provider initialization on a real client id. When unset/empty/whitespace
  // we render the app without GoogleOAuthProvider so the SDK never receives an
  // empty string (which it treats as valid config and logs errors for). The
  // login page (app/auth/login/page.tsx) shows a disabled "Google login
  // unavailable" fallback with tooltip + dev console.warn in this state.

  // Resolve the document lang attribute from the locale cookie set by the
  // locale middleware. Falls back to "en" so SSR always produces valid HTML.
  const cookieStore = await cookies();
  const rawLocale = cookieStore.get('NEXT_LOCALE')?.value;
  const htmlLang = rawLocale && isSupportedLocale(rawLocale) ? rawLocale : 'en';
  // Issue #1140: derive `dir` from the same request locale as `lang`. Using the
  // default locale forced `dir="ltr"` on every page, including RTL locales.
  const documentDirection = getLocaleDirection(htmlLang);

  const inner = (
    <I18nProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <ConditionalAppProviders>{children}</ConditionalAppProviders>
        <Toaster />
        <div id="announcer" aria-live="polite" aria-atomic="true" className="sr-only" />
      </ThemeProvider>
      {/* Issue #1140: the i18n debug widget is development-only. */}
      {process.env.NODE_ENV !== "production" ? <TranslationCoveragePanel /> : null}
    </I18nProvider>
  );

  return (
    <html
      lang={htmlLang}
      dir={documentDirection}
      suppressHydrationWarning
      className={cn(dmSans.variable, fraunces.variable, "font-sans antialiased")}
    >
      <body
        className={cn(
          dmSans.variable,
          fraunces.variable,
          "min-h-screen bg-background font-sans text-foreground"
        )}
      >
        <RouteProgress />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[110] focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-foreground focus:ring-offset-2 focus:ring-offset-background"
        >
          Skip to main content
        </a>
        {googleClientId ? (
          <GoogleOAuthProvider clientId={googleClientId}>{inner}</GoogleOAuthProvider>
        ) : (
          inner
        )}
      </body>
    </html>
  );
}
