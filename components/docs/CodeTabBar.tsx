"use client";

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface CodeTab {
  id: string;
  label: string;
}

interface CodeTabBarProps {
  tabs: CodeTab[];
  /** Index of the selected tab. */
  active: number;
  onChange: (index: number) => void;
  /** Accessible name of the tab list. */
  label: string;
  /** Prefix for tab/panel ids: `${baseId}-tab-${i}` and `${baseId}-panel-${i}`. */
  baseId: string;
  /** Set when one panel is reused for every tab instead of one panel per tab. */
  panelId?: string;
  /** Trailing control, usually the copy button. */
  action?: ReactNode;
}

/**
 * Language tab bar shared by the docs request examples and the developer
 * portal. Implements the WAI-ARIA tabs pattern: roving tabindex and
 * arrow/Home/End navigation.
 */
export function CodeTabBar({
  tabs,
  active,
  onChange,
  label,
  baseId,
  panelId,
  action,
}: CodeTabBarProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const focusTab = (index: number) => {
    onChange(index);
    tabRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    switch (event.key) {
      case 'ArrowRight':
        event.preventDefault();
        focusTab((active + 1) % tabs.length);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        focusTab((active - 1 + tabs.length) % tabs.length);
        break;
      case 'Home':
        event.preventDefault();
        focusTab(0);
        break;
      case 'End':
        event.preventDefault();
        focusTab(tabs.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div className="flex items-center border-b border-border bg-muted pr-1">
      <div
        role="tablist"
        aria-label={label}
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-2"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${index}`}
            aria-selected={index === active}
            aria-controls={panelId ?? `${baseId}-panel-${index}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => onChange(index)}
            onKeyDown={handleKeyDown}
            className={cn(
              'whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-medium transition-colors',
              index === active
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {action}
    </div>
  );
}
