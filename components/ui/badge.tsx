import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { STATUS_VARIANT_CLASSES } from "@/lib/status/palette"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background has-[[data-icon=inline-end]]:pr-1.5 has-[[data-icon=inline-start]]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:!size-3",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-hover",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_srgb,var(--secondary),var(--foreground)_8%)]",
        destructive: STATUS_VARIANT_CLASSES.destructive,
        success: STATUS_VARIANT_CLASSES.success,
        warning: STATUS_VARIANT_CLASSES.warning,
        error: STATUS_VARIANT_CLASSES.error,
        info: STATUS_VARIANT_CLASSES.info,
        pending: STATUS_VARIANT_CLASSES.pending,
        progress: STATUS_VARIANT_CLASSES.progress,
        neutral: STATUS_VARIANT_CLASSES.neutral,
        outline:
          "border-border text-foreground hover:bg-muted hover:text-foreground",
        ghost:
          "text-foreground hover:bg-muted hover:text-foreground dark:hover:bg-muted/50",
        link: "text-amber-700 underline-offset-4 hover:underline dark:text-primary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export type BadgeProps = useRender.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: BadgeProps) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
