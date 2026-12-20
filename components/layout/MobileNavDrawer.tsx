"use client";

import React, { useCallback, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { X, Settings, Globe } from 'lucide-react';
import { Button } from '@/components/ui';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { LanguageSelector } from '@/components/i18n/LanguageSelector';
import { useAuthStore } from '@/lib/store/authStore';
import { useWalletStore } from '@/lib/store/walletStore';
import { useNotify } from '@/lib/hooks/useNotify';
import { stripLocalePrefix } from '@/lib/i18n/locales';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  navItems: NavItem[];
  brandLabel?: string;
  logo?: React.ReactNode;
  userFooter?: React.ReactNode;
}

export const MobileNavDrawer = ({
  isOpen,
  onClose,
  navItems,
  brandLabel = 'BettaPay',
  logo,
  userFooter,
}: MobileNavDrawerProps) => {
  const { t } = useTranslation();
  const rawPathname = usePathname();
  const pathname = stripLocalePrefix(rawPathname ?? '');
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const prevPathnameRef = useRef(rawPathname);

  const network = useWalletStore((s) => s.network);
  const setNetwork = useWalletStore((s) => s.setNetwork);
  const notify = useNotify();
  const isTestnet = network === 'testnet';

  const handleSelectNetwork = useCallback(
    (nextNetwork: 'testnet' | 'public') => {
      if (nextNetwork === network) return;
      setNetwork(nextNetwork);
      notify.success(
        nextNetwork === 'testnet'
          ? 'Switched to Stellar Testnet (Sandbox mode)'
          : 'Switched to Stellar Mainnet (Live settlement mode)'
      );
    },
    [network, setNetwork, notify]
  );

  // Close the drawer automatically only when the route actually changes
  useEffect(() => {
    if (prevPathnameRef.current !== rawPathname) {
      prevPathnameRef.current = rawPathname;
      if (isOpen) {
        onClose();
      }
    }
  }, [rawPathname, isOpen, onClose]);

  // Lock scroll when open, focus close button
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      const timer = setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 50);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
    }
  }, [isOpen]);

  // Trap focus inside the drawer & handle Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusableElements = drawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Backdrop overlay */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 motion-reduce:transition-none md:hidden',
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer content panel - overlay-with-scrim pattern below md */}
      <div
        ref={drawerRef}
        id="mobile-nav"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-sidebar border-r border-sidebar-border shadow-surface-xl transform transition-transform duration-300 ease-in-out motion-reduce:transition-none md:hidden flex flex-col pb-safe',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-sidebar-border flex-shrink-0">
          {logo ? (
            logo
          ) : (
            <span className="font-heading font-bold text-xl tracking-tight text-sidebar-foreground">
              {brandLabel}
            </span>
          )}
          <Button
            ref={closeButtonRef}
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="text-sidebar-foreground/60 hover:text-sidebar-foreground min-h-[44px] min-w-[44px]"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        {/* Scrollable Navigation Items */}
        <nav
          aria-label="Mobile drawer navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-1"
        >
          {navItems.map((item) => {
            const isActive = pathname === item.href || (pathname ?? '').startsWith(item.href + '/');
            const Icon = item.icon as unknown as React.ComponentType<{ className?: string }>;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors motion-reduce:transition-none min-h-[44px] outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isActive
                    ? 'bg-primary/10 text-sidebar-foreground font-semibold border border-primary/30 shadow-xs'
                    : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground font-medium border border-transparent'
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0 transition-colors',
                    isActive
                      ? 'text-primary'
                      : 'text-muted-foreground group-hover:text-sidebar-foreground'
                  )}
                  aria-hidden="true"
                />
                <span className="flex-1 truncate">{item.label}</span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Drawer Controls & Single User Footer */}
        <div className="mt-auto flex-shrink-0 border-t border-sidebar-border bg-sidebar">
          <div className="px-4 py-3 space-y-3 border-b border-sidebar-border">
            {/* Network Switcher */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Network</span>
                </span>
                <span className="text-[11px] font-semibold text-sidebar-foreground">
                  {isTestnet ? 'Testnet' : 'Mainnet'}
                </span>
              </div>
              <div
                className={cn(
                  'grid grid-cols-2 p-0.5 rounded-xl border text-xs font-medium transition-colors',
                  isTestnet
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-emerald-500/40 bg-emerald-500/10'
                )}
                role="group"
                aria-label="Stellar network environment"
              >
                <button
                  type="button"
                  onClick={() => handleSelectNetwork('testnet')}
                  aria-pressed={isTestnet}
                  className={cn(
                    'min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isTestnet
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-muted-foreground hover:text-sidebar-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      isTestnet ? 'bg-slate-950' : 'bg-amber-500'
                    )}
                    aria-hidden="true"
                  />
                  Testnet
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectNetwork('public')}
                  aria-pressed={!isTestnet}
                  className={cn(
                    'min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    !isTestnet
                      ? 'bg-emerald-500 text-slate-950 shadow-xs'
                      : 'text-muted-foreground hover:text-sidebar-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full',
                      !isTestnet ? 'bg-slate-950' : 'bg-emerald-500'
                    )}
                    aria-hidden="true"
                  />
                  Mainnet
                </button>
              </div>
            </div>

            {/* Language Switcher */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t('common.language', { defaultValue: 'Language' })}
              </span>
              <LanguageSelector />
            </div>
          </div>

          {userFooter ? (
            <div data-testid="drawer-user-footer" className="px-4 py-3">
              {userFooter}
            </div>
          ) : (
            <UserProfileFooter onClose={onClose} />
          )}
        </div>
      </div>
    </>
  );
};

interface UserProfileFooterProps {
  onClose: () => void;
}

function UserProfileFooter({ onClose }: UserProfileFooterProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';
  const avatarSrc = user?.avatarUrl?.trim() || undefined;

  return (
    <div data-testid="drawer-user-footer" className="px-4 py-3 space-y-2">
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9 border border-sidebar-border shrink-0">
          {avatarSrc ? <AvatarImage src={avatarSrc} alt={user?.name ?? 'User'} /> : null}
          <AvatarFallback className="bg-primary text-primary-foreground text-xs font-bold">
            {initials}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-sidebar-foreground truncate">
            {user?.name ?? 'User'}
          </p>
          <p className="text-xs text-muted-foreground truncate">
            {user?.email ?? 'user@example.com'}
          </p>
        </div>
      </div>

      <Link
        href="/settings"
        onClick={onClose}
        className={cn(
          'flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors min-h-[44px] outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
        )}
      >
        <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{t('navigation.settings', { defaultValue: 'Settings' })}</span>
      </Link>
    </div>
  );
}
