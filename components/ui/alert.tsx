import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { STATUS_VARIANT_CLASSES } from "@/lib/status/palette"
import { cn } from "@/lib/utils"

const alertVariants = cva(
  "relative w-full rounded-xl border px-4 py-3 text-sm [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-3.5 [&>svg]:size-4 [&>svg~*]:pl-7",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-card-foreground",
        info: STATUS_VARIANT_CLASSES.info,
        warning: STATUS_VARIANT_CLASSES.warning,
        pending: STATUS_VARIANT_CLASSES.pending,
        success: STATUS_VARIANT_CLASSES.success,
        error: STATUS_VARIANT_CLASSES.error,
        destructive: STATUS_VARIANT_CLASSES.destructive,
        progress: STATUS_VARIANT_CLASSES.progress,
        neutral: STATUS_VARIANT_CLASSES.neutral,
      },
    },
    defaultVariants: { variant: "default" },
  }
)

const Alert = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof alertVariants>
>(({ className, variant, role, ...props }, ref) => {
  const resolvedRole =
    role ?? (variant === "destructive" || variant === "error" ? "alert" : "status")
  return (
    <div
      ref={ref}
      data-slot="alert"
      data-variant={variant ?? "default"}
      role={resolvedRole}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  )
})
Alert.displayName = "Alert"

const AlertTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => {
  return (
    <p
      ref={ref}
      data-slot="alert-title"
      className={cn("mb-1 font-semibold leading-none tracking-tight", className)}
      {...props}
    />
  )
})
AlertTitle.displayName = "AlertTitle"

const AlertDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => {
  return (
    <div
      ref={ref}
      data-slot="alert-description"
      className={cn("text-sm [&_p]:leading-relaxed", className)}
      {...props}
    />
  )
})
AlertDescription.displayName = "AlertDescription"

export { Alert, AlertTitle, AlertDescription, alertVariants }
