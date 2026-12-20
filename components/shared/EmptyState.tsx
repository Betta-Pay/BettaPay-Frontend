import { type ReactNode } from 'react';
import { type LucideIcon } from 'lucide-react';
import { Button, type ButtonProps } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface EmptyStateAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon;
  variant?: ButtonProps['variant'];
  disabled?: boolean;
}

export type EmptyStateSize = 'default' | 'compact';
export type EmptyStateVariant = 'default' | 'card' | 'table';

export interface EmptyStateProps {
  /** Icon rendered in the badge when no custom illustration is provided. */
  icon?: LucideIcon;
  /** Custom illustration or graphic rendered above the title. */
  illustration?: ReactNode;
  title: string;
  description?: ReactNode;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  /** Custom action slot rendered alongside or in place of `action`/`secondaryAction`. */
  actions?: ReactNode;
  /** Size preset. `compact` remains supported as a shorthand for `size="compact"`. */
  size?: EmptyStateSize;
  compact?: boolean;
  /** Layout/surface preset for pages (`default`), `card` containers, or `table` bodies. */
  variant?: EmptyStateVariant;
  /** When set, wraps the empty state in a `<tr data-slot="empty-state-row"><td colSpan={colSpan}>` for `<TableBody>`. */
  colSpan?: number;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  secondaryAction,
  actions,
  size,
  compact = false,
  variant,
  colSpan,
  className,
}: EmptyStateProps) {
  const resolvedVariant: EmptyStateVariant =
    variant ?? (colSpan !== undefined ? 'table' : 'default');
  const resolvedSize: EmptyStateSize =
    size ?? (compact || resolvedVariant === 'table' ? 'compact' : 'default');
  const isCompact = resolvedSize === 'compact';

  const PrimaryIcon = action?.icon;
  const SecondaryIcon = secondaryAction?.icon;
  const hasActions = Boolean(action || secondaryAction || actions);
  const buttonSize = isCompact ? 'sm' : 'default';

  const content = (
    <div
      data-slot="empty-state"
      data-size={resolvedSize}
      data-variant={resolvedVariant}
      className={cn(
        'flex w-full flex-col items-center justify-center text-center whitespace-normal',
        isCompact ? 'py-6 px-4' : 'py-10 px-4 sm:py-14 sm:px-6',
        resolvedVariant === 'card' &&
          'rounded-xl border border-dashed border-border bg-card/60 shadow-xs',
        className,
      )}
      role="status"
      aria-label={title}
    >
      {illustration ? (
        <div
          data-slot="empty-state-illustration"
          className={cn(
            'flex items-center justify-center',
            isCompact ? 'mb-2.5' : 'mb-4',
          )}
          aria-hidden="true"
        >
          {illustration}
        </div>
      ) : Icon ? (
        <div
          data-slot="empty-state-icon"
          className={cn(
            'flex shrink-0 items-center justify-center border border-primary/25 bg-primary/10 text-primary shadow-xs',
            isCompact
              ? 'mb-2.5 size-10 rounded-xl'
              : 'mb-4 size-12 rounded-2xl ring-4 ring-primary/5 sm:size-14',
          )}
          aria-hidden="true"
        >
          <Icon className={cn(isCompact ? 'size-5' : 'size-6 sm:size-7')} />
        </div>
      ) : null}

      <p
        data-slot="empty-state-title"
        className={cn(
          'font-semibold tracking-tight text-foreground leading-snug',
          isCompact
            ? 'font-sans text-sm mb-1'
            : 'font-heading text-base sm:text-lg mb-1.5',
        )}
      >
        {title}
      </p>

      {description && (
        <p
          data-slot="empty-state-description"
          className={cn(
            'text-muted-foreground leading-relaxed text-balance',
            isCompact ? 'max-w-xs text-xs' : 'max-w-sm text-xs sm:text-sm',
          )}
        >
          {description}
        </p>
      )}

      {hasActions && (
        <div
          data-slot="empty-state-actions"
          className={cn(
            'flex flex-wrap items-center justify-center gap-2.5',
            isCompact ? 'mt-3.5' : 'mt-5',
          )}
        >
          {action && (
            <Button
              type="button"
              variant={action.variant ?? 'default'}
              size={buttonSize}
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {PrimaryIcon && <PrimaryIcon className="size-4" aria-hidden="true" />}
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              type="button"
              variant={secondaryAction.variant ?? 'outline'}
              size={buttonSize}
              disabled={secondaryAction.disabled}
              onClick={secondaryAction.onClick}
            >
              {SecondaryIcon && (
                <SecondaryIcon className="size-4" aria-hidden="true" />
              )}
              {secondaryAction.label}
            </Button>
          )}
          {actions}
        </div>
      )}
    </div>
  );

  if (colSpan !== undefined) {
    return (
      <tr
        data-slot="empty-state-row"
        className="border-0 hover:bg-transparent"
      >
        <td colSpan={colSpan} className="p-0 align-middle whitespace-normal">
          {content}
        </td>
      </tr>
    );
  }

  return content;
}
