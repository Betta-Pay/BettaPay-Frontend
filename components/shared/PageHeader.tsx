import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  /** Eyebrow label rendered above the title. */
  preTitle?: ReactNode;
  /** Preferred alias for `preTitle`. */
  eyebrow?: ReactNode;
  /** Optional breadcrumb trail rendered above the header row. */
  breadcrumb?: ReactNode;
  /** Action buttons or controls aligned right on desktop and stacked on mobile. */
  actions?: ReactNode;
  className?: string;
  titleClassName?: string;
  actionsClassName?: string;
}

export function PageHeader({
  title,
  description,
  preTitle,
  eyebrow,
  breadcrumb,
  actions,
  className,
  titleClassName,
  actionsClassName,
}: PageHeaderProps) {
  const eyebrowContent = eyebrow ?? preTitle;

  return (
    <div
      data-slot="page-header"
      className={cn('flex flex-col gap-3 min-w-0', className)}
    >
      {breadcrumb && (
        <div
          data-slot="page-header-breadcrumb"
          className="min-w-0 text-xs text-muted-foreground"
        >
          {breadcrumb}
        </div>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1 space-y-1.5">
          {eyebrowContent && (
            <p
              data-slot="page-header-eyebrow"
              className="text-xs font-semibold tracking-widest text-primary uppercase"
            >
              {eyebrowContent}
            </p>
          )}
          <h1
            className={cn(
              'text-2xl sm:text-3xl font-bold text-foreground tracking-tight break-words',
              titleClassName
            )}
          >
            {title}
          </h1>
          {description && (
            <p className="text-muted-foreground text-sm leading-relaxed max-w-2xl">
              {description}
            </p>
          )}
        </div>

        {actions && (
          <div
            data-slot="page-header-actions"
            className={cn(
              'flex flex-wrap items-center gap-2.5 w-full sm:w-auto sm:flex-nowrap sm:justify-end sm:shrink-0',
              actionsClassName
            )}
          >
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
