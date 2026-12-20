import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const progressVariants = cva(
  "relative w-full overflow-hidden rounded-full bg-secondary/80 ring-1 ring-inset ring-border dark:bg-muted/80",
  {
    variants: {
      size: {
        sm: "h-1.5",
        default: "h-2",
        lg: "h-3",
      },
    },
    defaultVariants: {
      size: "default",
    },
  }
)

const progressIndicatorVariants = cva(
  "h-full w-full flex-1 rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-transform",
  {
    variants: {
      variant: {
        default: "bg-primary",
        success: "bg-status-ok",
        warning: "bg-status-warn",
        destructive: "bg-status-down",
        info: "bg-status-info",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

interface ProgressProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof progressVariants>,
    VariantProps<typeof progressIndicatorVariants> {
  /** 0–100. Values outside the range are clamped. */
  value?: number
  /** Accessible label for the bar. */
  label?: string
  /** Optional class override for the filled indicator bar. */
  indicatorClassName?: string
}

/**
 * A minimal determinate progress bar. Used for KYB document upload progress
 * (issue #458); kept dependency-free so it works in any surface.
 */
function Progress({
  value = 0,
  label,
  size = "default",
  variant = "default",
  className,
  indicatorClassName,
  ...props
}: ProgressProps) {
  const safeValue = Number.isFinite(value) ? value : 0
  const pct = Math.max(0, Math.min(100, Math.round(safeValue)))
  return (
    <div
      data-slot="progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
      className={cn(progressVariants({ size }), className)}
      {...props}
    >
      <div
        data-slot="progress-indicator"
        className={cn(progressIndicatorVariants({ variant }), indicatorClassName)}
        style={{ transform: `translateX(-${100 - pct}%)` }}
      />
    </div>
  )
}

export { Progress, progressVariants }
