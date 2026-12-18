import * as React from "react"
import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all duration-150 outline-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:translate-y-px disabled:pointer-events-none disabled:opacity-50 disabled:active:translate-y-0 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-button hover:bg-primary-hover",
        outline:
          "border-border bg-background text-foreground hover:border-input hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:bg-card dark:hover:bg-accent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_srgb,var(--secondary),var(--foreground)_8%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "text-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "border-[color-mix(in_srgb,var(--destructive)_35%,transparent)] bg-card text-destructive hover:bg-status-down-bg hover:text-status-down focus-visible:ring-destructive dark:bg-[color-mix(in_srgb,var(--destructive)_15%,transparent)] dark:hover:bg-[color-mix(in_srgb,var(--destructive)_25%,transparent)]",
        link: "text-amber-700 underline-offset-4 hover:underline dark:text-primary",
      },
      size: {
        xs: "h-8 gap-1.5 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-9 gap-1.5 rounded-md px-3 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        default: "h-11 gap-2 px-4 text-sm",
        lg: "h-12 gap-2 px-5 text-base",
        icon: "size-11",
        "icon-xs": "size-8 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-9 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Disables the button and renders an aligned loading spinner. */
    loading?: boolean
    /** Optional label displayed next to the spinner while loading. */
    loadingText?: React.ReactNode
  }

const ICON_SIZES = new Set(["icon", "icon-xs", "icon-sm", "icon-lg"])

const Button = React.forwardRef<
  React.ComponentRef<typeof ButtonPrimitive>,
  ButtonProps
>(
  (
    {
      className,
      variant = "default",
      size = "default",
      loading = false,
      loadingText,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const isIconOnly = size ? ICON_SIZES.has(size) : false
    const isDisabled = Boolean(disabled || loading)

    return (
      <ButtonPrimitive
        ref={ref}
        data-slot="button"
        data-loading={loading ? "" : undefined}
        aria-busy={loading || undefined}
        disabled={isDisabled}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      >
        {loading && (
          <Loader2
            data-slot="button-spinner"
            className="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        )}
        {(loading && isIconOnly)
          ? null
          : loading && loadingText !== undefined
            ? loadingText
            : children}
      </ButtonPrimitive>
    )
  }
)

Button.displayName = "Button"

export { Button, buttonVariants }
