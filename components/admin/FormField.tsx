import type { ReactNode } from "react";
import { Label } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface FormFieldControlProps {
  id: string;
  "aria-required"?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/** Label, control, and a hint that gives way to an inline error, wired for assistive tech. */
export function FormField({
  id,
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (control: FormFieldControlProps) => ReactNode;
}) {
  const messageId = `${id}-message`;
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id} required={required} error={Boolean(error)}>
        {label}
      </Label>
      {children({
        id,
        "aria-required": required || undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error || hint ? messageId : undefined,
      })}
      {(error || hint) && (
        <p id={messageId} className={cn("text-xs", error ? "font-medium text-destructive" : "text-muted-foreground")}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
