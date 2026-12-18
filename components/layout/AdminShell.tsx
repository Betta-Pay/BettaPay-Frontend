"use client";

import { useState } from 'react';
import { AdminSidebar } from './AdminSidebar';
import { adminNavItems } from '@/lib/navigation/adminNav';
import { PageTransition, ErrorBoundary } from '@/components/shared';
import { MobileNavDrawer } from './MobileNavDrawer';
import { Topbar } from './Topbar';
import Footer from './Footer';
import Image from 'next/image';
import { CommandPalette } from '@/components/command/CommandPalette';
import { ThemePreferenceSync } from './ThemePreferenceSync';
import { useAlertUnreadCount } from '@/lib/alerts/useAlertFeed';

/**
 * Interactive admin chrome (sidebar, drawer, topbar, command palette).
 *
 * Only rendered by `app/(admin)/layout.tsx` after the server has confirmed an
 * admin session, so non-admins never receive this chunk (issue #776).
 */
export function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const alertUnreadCount = useAlertUnreadCount();

  return (
    <div
      className="flex h-screen h-dvh overflow-hidden bg-background"
      data-testid="admin-shell"
    >
      <ThemePreferenceSync />
      <AdminSidebar />
      <MobileNavDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        navItems={adminNavItems}
        brandLabel="BettaPay ADMIN"
        logo={
          <span className="font-bold text-xl tracking-tight text-sidebar-foreground flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center p-1">
              <Image src="/logo.png" alt="BettaPay Logo" width={32} height={32} className="w-full h-full object-contain" />
            </div>
            BettaPay <span className="text-primary text-sm font-normal ml-0.5">ADMIN</span>
          </span>
        }
        userFooter={
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-bold text-secondary-foreground border border-border/30">
              AD
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-medium text-sidebar-foreground">System Admin</span>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                Superuser
              </span>
            </div>
          </div>
        }
      />
      
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar
          onMenuClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          isMenuOpen={mobileMenuOpen}
          title="Platform Operations"
          alertUnreadCount={alertUnreadCount}
          hideCreateLink
        />
        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto bg-background/50">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
            <PageTransition>
              <ErrorBoundary>
                {children}
              </ErrorBoundary>
            </PageTransition>
          </div>
        </main>
        <Footer />
      </div>

      <CommandPalette role="admin" />
    </div>
  );
}
