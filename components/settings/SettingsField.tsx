import type { ReactNode } from 'react';
import { Label } from '@/components/ui';
import { cn } from '@/lib/utils';

interface SettingsFieldProps {
  /** Id of the control; hint and error ids derive from it (see `fieldAria`). */
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string | null;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** ARIA props linking a control to its `SettingsField` error message. */
export function fieldAria(id: string, error?: string | null) {
  return {
    'aria-invalid': Boolean(error),
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}

/** Label, control, hint and error stack used across Merchant Settings. */
export function SettingsField({
  id,
  label,
  required,
  error,
  hint,
  className,
  children,
}: SettingsFieldProps) {
  return (
    <div className={cn('min-w-0 space-y-2', className)}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
