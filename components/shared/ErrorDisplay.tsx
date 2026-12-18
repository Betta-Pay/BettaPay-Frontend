"use client";

import * as React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui';
import { STATUS_TONE_BADGE } from '@/lib/status/palette';
import { cn } from '@/lib/utils';

export interface ErrorDisplayProps {
  title?: string;
  message?: string;
  errors?: Record<string, string>;
  requestId?: string;
  details?: string;
  onRetry?: () => void;
  variant?: 'inline' | 'banner';
  className?: string;
  /** Overrides the retry button label ("Try Again" by default). */
  retryLabel?: string;
}

export function ErrorDisplay({
  title,
  message = 'Failed to load data. Please check your connection.',
  errors,
  requestId,
  details,
  onRetry,
  variant = 'inline',
  className,
  retryLabel = 'Try Again',
}: ErrorDisplayProps) {
  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false);
  const detailsId = React.useId();

  const fieldEntries = errors ? Object.entries(errors) : [];
  const hasFieldErrors = fieldEntries.length > 0;
  const hasDiagnostics = Boolean(requestId || details);

  return (
    <div
      role="alert"
      data-slot="error-display"
      data-variant={variant}
      className={cn(
        'w-full rounded-xl border p-4 text-left shadow-xs',
        STATUS_TONE_BADGE.down,
        variant === 'banner' ? 'sm:px-5 sm:py-4' : '',
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-status-down"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            {title && (
              <p className="text-sm font-semibold leading-snug text-status-down">
                {title}
              </p>
            )}
            <p className="text-sm font-medium leading-snug break-words text-status-down">
              {message}
            </p>

            {hasFieldErrors && (
              <ul className="m-0 list-none space-y-1 p-0 pt-1 text-xs leading-relaxed text-status-down">
                {fieldEntries.map(([field, errorMsg]) => (
                  <li key={field} className="break-words">
                    <span className="font-semibold">{field}:</span> {errorMsg}
                  </li>
                ))}
              </ul>
            )}

            {hasDiagnostics && (
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={isDetailsOpen}
                  aria-controls={detailsId}
                  onClick={() => setIsDetailsOpen((open) => !open)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-status-down underline-offset-4 transition-colors hover:bg-card/60 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <svg
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                    className={cn(
                      'h-3.5 w-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none',
                      isDetailsOpen && 'rotate-90'
                    )}
                  >
                    <path
                      d="M6 4l4 4-4 4"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>
                    {isDetailsOpen ? 'Hide diagnostic details' : 'Diagnostic details'}
                  </span>
                </button>

                {isDetailsOpen && (
                  <div
                    id={detailsId}
                    className="mt-2 space-y-1.5 rounded-lg border border-status-down-border bg-card px-3 py-2.5 text-xs text-card-foreground"
                  >
                    {requestId && (
                      <p className="font-mono break-all">
                        <span className="font-sans font-semibold text-muted-foreground">
                          Request ID:{' '}
                        </span>
                        {requestId}
                      </p>
                    )}
                    {details && (
                      <p className="font-mono whitespace-pre-wrap break-words text-card-foreground">
                        {details}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {onRetry && (
          <div className="flex shrink-0 items-center sm:self-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[44px] w-full gap-1.5 border-status-down-border bg-card px-3.5 font-semibold text-status-down hover:bg-background hover:text-status-down focus-visible:ring-destructive sm:min-h-[36px] sm:w-auto"
              onClick={onRetry}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{retryLabel}</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
