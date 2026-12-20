"use client";

import { useEffect, useRef, type RefObject } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowRight, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { stripLocalePrefix } from '@/lib/i18n/locales';
import { docsNavigation } from '@/lib/docs/navigation';
import { orderedGuides } from '@/lib/guides';

interface NavTreeProps {
  activeSection: string;
  onNavigate?: () => void;
}

/** The nested navigation list, shared by the desktop rail and the mobile drawer. */
function NavTree({ activeSection, onNavigate }: NavTreeProps) {
  const rawPathname = usePathname();
  const pathname = rawPathname
    ? stripLocalePrefix(rawPathname).replace(/\/+$/, '') || '/'
    : '';

  return (
    <nav aria-label="Documentation" className="space-y-6">
      {docsNavigation.map((group) => (
        <div key={group.id}>
          <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.title}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const itemHref = item.href?.replace(/\/+$/, '');
              const active = item.href
                ? pathname === itemHref
                : item.id === activeSection;
              const itemClassName = cn(
                'block rounded-md border-l-2 px-3 py-1.5 text-sm transition-colors',
                active
                  ? 'border-primary bg-primary/5 font-medium text-foreground'
                  : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
              );
              return (
                <li key={item.id}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={itemClassName}
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <a
                      href={`#${item.id}`}
                      onClick={onNavigate}
                      aria-current={active ? 'location' : undefined}
                      className={itemClassName}
                    >
                      {item.title}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div>
        <p className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Integration Guides
        </p>
        <ul className="space-y-0.5">
          {orderedGuides.map((guide) => {
            const active = pathname === guide.href.replace(/\/+$/, '');
            return (
              <li key={guide.slug}>
                <Link
                  href={guide.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'block rounded-md border-l-2 px-3 py-1.5 text-sm transition-colors',
                    active
                      ? 'border-primary bg-primary/5 font-medium text-foreground'
                      : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {guide.title}
                </Link>
              </li>
            );
          })}
          <li>
            <Link
              href="/guides"
              onClick={onNavigate}
              aria-current={pathname === '/guides' ? 'page' : undefined}
              className={cn(
                'flex items-center gap-1 rounded-md border-l-2 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted',
                pathname === '/guides'
                  ? 'border-primary bg-primary/5 text-foreground'
                  : 'border-transparent text-primary',
              )}
            >
              All guides
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

interface DocsSidebarProps {
  activeSection: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
  /** Optional element that opened the drawer, to restore focus on close. */
  triggerRef?: RefObject<HTMLElement>;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * Persistent documentation navigation. Renders a fixed 280px rail on desktop
 * (≥ lg) and a slide-out drawer on smaller viewports, both driven by the same
 * nav tree and the scroll-spy `activeSection`.
 */
export function DocsSidebar({
  activeSection,
  mobileOpen,
  onMobileClose,
  triggerRef,
}: DocsSidebarProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const onMobileCloseRef = useRef(onMobileClose);

  // Keep the latest close handler without making it an effect dependency: an
  // inline callback from the parent would otherwise tear down and re-run the
  // scroll-lock/focus effect on every scroll-spy render while the drawer is open.
  onMobileCloseRef.current = onMobileClose;

  // Lock body scroll, move focus into the drawer, trap Tab and close on Escape
  // while open. Restores the previous scroll state and focus on close.
  useEffect(() => {
    if (!mobileOpen) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const returnFocusTarget = triggerRef?.current ?? previouslyFocused;

    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const getFocusable = () => {
      const drawer = drawerRef.current;
      if (!drawer) return [];
      return Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onMobileCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const drawer = drawerRef.current;
      const focusable = getFocusable();
      if (!drawer) return;

      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const focusInside = active instanceof Node && drawer.contains(active);

      if (event.shiftKey) {
        if (!focusInside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!focusInside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    // At lg the persistent rail takes over; close the drawer so it can't leave
    // the page scroll-locked after a resize or tablet rotation.
    const onResize = () => {
      if (window.innerWidth >= 1024) {
        onMobileCloseRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      document.body.style.overflow = previousOverflow;
      if (returnFocusTarget && document.contains(returnFocusTarget)) {
        returnFocusTarget.focus();
      }
    };
  }, [mobileOpen, triggerRef]);

  return (
    <>
      {/* Desktop rail */}
      <aside className="hidden w-[280px] shrink-0 border-r border-border lg:block">
        <div className="sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain px-4 py-8 supports-[height:100dvh]:max-h-[calc(100dvh-4rem)]">
          <NavTree activeSection={activeSection} />
        </div>
      </aside>

      {/* Mobile drawer */}
      <div
        className={cn(
          'fixed inset-0 z-50 transition-[opacity,visibility] duration-300 motion-reduce:transition-none lg:hidden',
          // `invisible` (visibility: hidden) also removes the drawer's links from
          // the tab order — opacity alone would leave focusable content inside an
          // aria-hidden subtree, letting keyboard users tab into an unseen menu.
          mobileOpen ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0',
        )}
        aria-hidden={!mobileOpen}
      >
        <div
          className="absolute inset-0 bg-black/50"
          onClick={onMobileClose}
          aria-hidden="true"
        />
        <div
          ref={drawerRef}
          id="docs-mobile-navigation"
          tabIndex={-1}
          className={cn(
            'absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col border-r border-border bg-card shadow-xl transition-transform duration-300 ease-in-out will-change-transform motion-reduce:transition-none focus:outline-none',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
          role="dialog"
          aria-modal="true"
          aria-label="Documentation navigation"
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
            <span className="text-sm font-semibold text-foreground">Documentation</span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onMobileClose}
              aria-label="Close navigation"
              className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-6">
            <NavTree activeSection={activeSection} onNavigate={onMobileClose} />
          </div>
        </div>
      </div>
    </>
  );
}
