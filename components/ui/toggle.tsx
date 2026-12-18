import * as React from "react"

import { cn } from "@/lib/utils"

export type ToggleProps = Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "role"
> & {
  checked: boolean
  label: string
  onCheckedChange?: (checked: boolean) => void
  size?: "sm" | "default"
  hideLabel?: boolean
}

const Toggle = React.forwardRef<HTMLButtonElement, ToggleProps>(
  (
    {
      checked,
      label,
      onCheckedChange,
      onClick,
      size = "default",
      hideLabel = false,
      disabled = false,
      type = "button",
      className,
      ...props
    },
    ref
  ) => {
    const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
      if (disabled) return
      onCheckedChange?.(!checked)
      onClick?.(event)
    }

    return (
      <div className="inline-flex items-center gap-2.5">
        {!hideLabel && (
          <span
            aria-hidden="true"
            className={cn(
              "w-6 select-none text-xs font-semibold transition-colors",
              checked ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {checked ? "On" : "Off"}
          </span>
        )}
        <button
          ref={ref}
          type={type}
          role="switch"
          aria-checked={checked}
          aria-label={label}
          data-slot="toggle"
          data-state={checked ? "checked" : "unchecked"}
          disabled={disabled}
          onClick={handleClick}
          className={cn(
            "relative inline-flex shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-150",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            "disabled:cursor-not-allowed disabled:opacity-50",
            size === "sm" ? "h-5 w-9 p-0.5" : "h-6 w-11 p-[3px]",
            checked
              ? "border-primary-hover bg-primary"
              : "border-input bg-muted",
            className
          )}
          {...props}
        >
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none block rounded-full shadow-xs transition-transform duration-150 motion-reduce:transition-none",
              size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4",
              checked
                ? size === "sm"
                  ? "translate-x-4 bg-primary-foreground"
                  : "translate-x-5 bg-primary-foreground"
                : "translate-x-0 bg-slate-600 dark:bg-slate-300"
            )}
          />
        </button>
      </div>
    )
  }
)

Toggle.displayName = "Toggle"

export { Toggle }
