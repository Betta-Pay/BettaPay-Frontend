"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export interface LabelProps extends React.ComponentProps<"label"> {
  /** Renders a subtle required asterisk indicator. */
  required?: boolean
  /** Applies destructive text styling when the associated field has an error. */
  error?: boolean
}

const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, required = false, error = false, children, ...props }, ref) => {
    return (
      <label
        ref={ref}
        data-slot="label"
        data-error={error ? "" : undefined}
        className={cn(
          "flex items-center gap-1.5 text-sm font-medium leading-snug text-foreground select-none",
          "peer-disabled:cursor-not-allowed peer-disabled:opacity-50",
          "group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50",
          error && "text-destructive",
          className
        )}
        {...props}
      >
        {children}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            *
          </span>
        )}
      </label>
    )
  }
)

Label.displayName = "Label"

export { Label }
