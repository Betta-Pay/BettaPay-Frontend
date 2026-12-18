"use client";

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { merchantNavItems } from '@/lib/navigation/merchantNav';
import { stripLocalePrefix } from '@/lib/i18n/locales';
import { Menu } from 'lucide-react';

const MOBILE_HREFS = ['/dashboard', '/payments', '/transactions', '/wallet'] as const;

const mobileNavItems = MOBILE_HREFS.map((href) => {
  const item = merchantNavItems.find((n) => n.href === href)!;
  return {
    ...item,
    labelKey: item.shortLabelKey || item.labelKey,
    label: item.shortLabel || item.label,
  };
});

// Routes where the payment-focused bottom bar should NOT appear.
// Settings and Developers are global/config surfaces, not primary payment actions.
// Auth/docs are outside the merchant layout but guard here defensively.
const HIDDEN_PREFIXES = ['/settings', '/developers', '/auth', '/docs', '/guides', '/onboarding', '/api'] as const;

// Only show on primary interactive surfaces (payment flows). Everything else hides the bar.
// This includes wallet, dashboard, payments, transactions (+ their sub-routes) and optionally settlement/fx.
// We explicitly hide settings/developers as called out in the issue.
function shouldShowBottomNav(pathname: string): boolean {
  const normalized = stripLocalePrefix(pathname);
  // Hide if matches any hidden prefix
  for (const prefix of HIDDEN_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(prefix + '/')) {
      return false;
    }
  }
  // Show only on intended surfaces - keep limited to mobile primary + settlement/fx which are transactional
  // For now allow dashboard, payments, transactions, wallet, settlement, fx - hide everything else inside merchant
  const allowedPrefixes = ['/dashboard', '/payments', '/transactions', '/wallet', '/settlement', '/fx'];
  return allowedPrefixes.some((p) => normalized === p || normalized.startsWith(p + '/'));
}

interface MobileBottomNavProps {
  onMoreClick?: () => void;
}

export const MobileBottomNav = ({ onMoreClick }: MobileBottomNavProps) => {
  const { t } = useTranslation();
  const rawPathname = usePathname();
  const pathname = stripLocalePrefix(rawPathname ?? '');

  // Route-based visibility - hide outside intended interactive surface
  if (!shouldShowBottomNav(rawPathname ?? '')) {
    return null;
  }

  return (
    <nav
      aria-label={t('navigation.mobileNavAriaLabel', { defaultValue: 'Mobile primary navigation' })}
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-card/95 backdrop-blur-md border-t border-border pb-safe shadow-nav-bottom"
    >
      <div className="flex items-stretch justify-around gap-0.5 px-1.5 py-1.5">
        {mobileNavItems.map((item) => {
          const isActive = pathname === item.href || (pathname ?? '').startsWith(item.href + '/');
          const Icon = item.icon as unknown as React.ComponentType<{ className?: string }>;
          // `NavItem.labelKey` is a plain string, so it needs the translation-key cast.
          const label = item.labelKey
            ? (t(item.labelKey as Parameters<typeof t>[0], { defaultValue: item.label }) as string)
            : item.label;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              aria-label={label}
              aria-controls="main-content"
              className={cn(
                // transition-colors: only animate color/background, not layout properties.
                // motion-reduce:transition-none: fully suppress transition for users who
                // prefer reduced motion — active state becomes an instant swap.
                "group flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 py-1 rounded-xl transition-colors motion-reduce:transition-none outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center px-3 py-1 rounded-full transition-colors motion-reduce:transition-none",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "group-hover:bg-muted"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    isActive ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                  )}
                  aria-hidden="true"
                />
              </span>
              <span
                className={cn(
                  "text-[10px] leading-tight text-center tracking-tight",
                  isActive
                    ? "font-semibold text-foreground"
                    : "font-medium text-muted-foreground group-hover:text-foreground"
                )}
              >
                {label}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onMoreClick}
          aria-label={t('navigation.moreOptions', { defaultValue: 'More navigation options' })}
          aria-expanded={false}
          aria-controls="mobile-nav"
          className="group flex-1 min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 py-1 rounded-xl transition-colors motion-reduce:transition-none text-muted-foreground hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="flex items-center justify-center px-3 py-1 rounded-full transition-colors motion-reduce:transition-none group-hover:bg-muted">
            <Menu
              className="w-4 h-4 shrink-0 text-muted-foreground group-hover:text-foreground"
              aria-hidden="true"
            />
          </span>
          <span className="text-[10px] font-medium leading-tight text-center tracking-tight text-muted-foreground group-hover:text-foreground">
            {t('navigation.more', { defaultValue: 'More' })}
          </span>
        </button>
      </div>
    </nav>
  );
};
