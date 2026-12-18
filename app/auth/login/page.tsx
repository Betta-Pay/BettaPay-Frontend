"use client";

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Loader2, Shield, Zap, Globe, ArrowRight, Wallet } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useTheme } from 'next-themes';

import { Button } from '@/components/ui';
import { WalletModalFallback } from '@/components/wallet/WalletModalFallback';
import { NetworkTooltip } from '@/components/ui/network-tooltip';
import { GoogleLogin } from '@react-oauth/google';
import { useAppTranslation } from '@/lib/i18n/useAppTranslation';
import { useLogin } from '@/lib/hooks/useLogin';
import { EmailLoginForm } from '@/components/auth/EmailLoginForm';
import { MagicLinkForm } from '@/components/auth/MagicLinkForm';
import { ROUTES } from '@/lib/navigation/routes';

import { shouldWarnMissingGoogleClientId } from '@/lib/utils/googleWarn';

const WalletModal = dynamic(() => import('@/components/wallet/WalletModal').then(m => m.WalletModal), { ssr: false });

const benefits = [
  { icon: Zap, key: 'settlement' },
  { icon: Globe, key: 'currency' },
  { icon: Shield, key: 'custody' },
];

export default function LoginPage() {
  const { t } = useAppTranslation();
  const { resolvedTheme } = useTheme();
  const {
    isWalletLoading,
    walletModalOpen,
    setWalletModalOpen,
    onGoogleSuccess,
    onWalletConnected,
    error,
  } = useLogin();

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  const googleConfigured = Boolean(googleClientId);
  const googleContainerRef = useRef<HTMLDivElement>(null);
  const [googleButtonWidth, setGoogleButtonWidth] = useState<string | undefined>(undefined);

  // Surface the missing-config situation to developers exactly once. The
  // warning belongs in an effect, not the render body: render-phase logging
  // fires twice under React 18 Strict Mode and runs on every render pass
  // (issue #1127). The module-level sentinel in googleWarn.ts keeps it to a
  // single log per bundle even though Strict Mode re-runs the effect and the
  // page may remount during HMR.
  useEffect(() => {
    if (googleConfigured) return;
    if (process.env.NODE_ENV === 'production') return;
    if (!shouldWarnMissingGoogleClientId()) return;

    // eslint-disable-next-line no-console
    console.warn(
      '[BettaPay] Google login is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID to enable Google sign-in.',
    );
  }, [googleConfigured]);

  useEffect(() => {
    if (!googleConfigured) return;
    const container = googleContainerRef.current;
    if (!container) return;

    const updateWidth = () => {
      const measured = Math.floor(container.clientWidth);
      if (measured > 0) {
        setGoogleButtonWidth(String(Math.min(400, Math.max(220, measured))));
      }
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, [googleConfigured]);

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Suspense fallback={<WalletModalFallback />}>
        <WalletModal
          isOpen={walletModalOpen}
          onClose={() => setWalletModalOpen(false)}
          onConnected={onWalletConnected}
        />
      </Suspense>

      {/* Heading */}
      <header className="mb-6">
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
          {t('login.title')}
        </h1>
        <p className="text-muted-foreground mt-1.5 text-sm leading-relaxed">
          {t('login.description')}
        </p>
      </header>

      {/* Primary auth actions: Email & Magic Link */}
      <div className="space-y-3" data-testid="primary-auth-actions">
        <EmailLoginForm />

        {/* Passwordless: email magic link (issue #466) */}
        <MagicLinkForm />
      </div>

      {/* Section divider */}
      <div className="relative my-6 flex items-center" role="separator" aria-label={t('login.or')}>
        <div className="flex-1 h-px bg-border" />
        <span className="px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t('login.or')}
        </span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Alternate auth actions: Google OAuth & Freighter Wallet */}
      <div className="space-y-3" data-testid="alternate-auth-actions">
        {googleConfigured ? (
          <div
            ref={googleContainerRef}
            data-testid="google-login-container"
            className="flex w-full min-h-[44px] items-center justify-center rounded-lg"
          >
            <GoogleLogin
              onSuccess={onGoogleSuccess}
              onError={() => error('Google login failed')}
              shape="rectangular"
              theme={resolvedTheme === 'dark' ? 'filled_black' : 'outline'}
              size="large"
              width={googleButtonWidth}
            />
          </div>
        ) : (
          <NetworkTooltip
            show
            id="google-login-missing-config"
            message="Google login not configured — set NEXT_PUBLIC_GOOGLE_CLIENT_ID"
            className="w-full"
          >
            <Button
              type="button"
              variant="outline"
              disabled
              aria-disabled="true"
              aria-describedby="google-login-missing-config"
              className="w-full justify-center gap-2.5 border-border bg-muted/40 text-muted-foreground cursor-not-allowed dark:bg-card/60"
              title="Google login not configured — set NEXT_PUBLIC_GOOGLE_CLIENT_ID"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4 shrink-0 opacity-60"
              >
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>Continue with Google</span>
            </Button>
          </NetworkTooltip>
        )}

        <Button
          type="button"
          variant="outline"
          onClick={() => setWalletModalOpen(true)}
          disabled={isWalletLoading}
          className="w-full justify-center gap-2.5 font-medium"
        >
          {isWalletLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Wallet className="h-4 w-4 text-primary" aria-hidden="true" />
          )}
          <span>{t('login.connectWallet')}</span>
        </Button>
      </div>

      {/* Register link */}
      <div className="mt-6 text-center">
        <span className="text-xs text-muted-foreground">Don&apos;t have an account? </span>
        <Link
          href={ROUTES.REGISTER}
          className="rounded text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Create an account
        </Link>
      </div>

      {/* Benefits strip */}
      <section aria-label="Platform benefits" className="mt-8 border-t border-border pt-6">
        <ul className="grid gap-3.5">
          {benefits.map((item) => (
            <li
              key={item.key}
              className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/30 p-3 dark:bg-muted/20"
            >
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10"
              >
                <item.icon className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">
                  {t(`login.benefits.${item.key}.title` as never)}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {t(`login.benefits.${item.key}.description` as never)}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <Link
          href={ROUTES.HOME}
          className="mt-5 inline-flex items-center gap-1.5 rounded text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t('login.learnMore')}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
