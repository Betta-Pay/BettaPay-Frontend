"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { stripLocalePrefix } from '@/lib/i18n/locales';
import { docsSectionIds, findNavItem, findNavItemByHref } from '@/lib/docs/navigation';
import { useScrollSpy } from '@/lib/hooks/useScrollSpy';
import { DocsSidebar } from './DocsSidebar';
import { DocsTOC } from './DocsTOC';
import { DocsBreadcrumbs } from './DocsBreadcrumbs';

interface DocsLayoutProps {
  children: React.ReactNode;
}

/**
 * Three-column documentation shell: a 280px sidebar (a slide-out drawer under
 * lg), an 800px-max content column, and a right-hand table of contents on xl.
 * The active section is tracked once here via scroll spy — with route-level
 * docs pages resolving their section from the pathname — and shared with the
 * sidebar, breadcrumbs and TOC.
 */
export function DocsLayout({ children }: DocsLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  // Normalize locale-prefixed and trailing-slash paths so route matching works
  // the same for `/docs/api`, `/en/docs/api` and `/docs/payments/`.
  const normalizedPathname = pathname
    ? stripLocalePrefix(pathname).replace(/\/+$/, '') || '/'
    : '';

  const routeItem = normalizedPathname
    ? findNavItemByHref(normalizedPathname) ??
      (normalizedPathname.startsWith('/docs/')
        ? findNavItem(normalizedPathname.slice('/docs/'.length))
        : undefined)
    : undefined;

  const scrolledSection = useScrollSpy(docsSectionIds);
  const activeSection = routeItem?.id ?? scrolledSection;

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // Close the drawer when navigating to a new docs page.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Header />

      {/* Mobile navigation bar (hamburger + breadcrumb) */}
      <div className="sticky top-16 z-30 flex h-12 min-w-0 items-center gap-3 border-b border-border bg-card/80 px-4 backdrop-blur-sm lg:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open documentation navigation"
          aria-expanded={mobileOpen}
          aria-controls="docs-mobile-navigation"
          aria-haspopup="dialog"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <DocsBreadcrumbs activeSection={activeSection} className="min-w-0 flex-1" />
      </div>

      <div className="mx-auto flex w-full max-w-[1400px] flex-1">
        <DocsSidebar
          activeSection={activeSection}
          mobileOpen={mobileOpen}
          onMobileClose={closeMobile}
          triggerRef={menuButtonRef}
        />

        {/* `main-content` matches the root layout's skip link; `data-docs-content`
            scopes the smooth-scroll rule in globals.css to this page. */}
        <main id="main-content" tabIndex={-1} data-docs-content className="min-w-0 flex-1">
          <div className="mx-auto max-w-[800px] px-6 py-10 lg:py-12">
            <DocsBreadcrumbs activeSection={activeSection} className="mb-8 hidden lg:flex" />
            {children}
          </div>
        </main>

        <DocsTOC activeSection={activeSection} />
      </div>

      <Footer />
    </div>
  );
}
