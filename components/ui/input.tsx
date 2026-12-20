import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@/lib/utils"

export interface InputProps extends React.ComponentProps<"input"> {
  /** Visual height variant matching Button and SelectTrigger geometry. */
  inputSize?: "sm" | "default" | "lg"
  /** Applies monospace tabular-numeral styling for amounts, codes, and addresses. */
  numeric?: boolean
  /** Marks the input as invalid alongside aria-invalid. */
  invalid?: boolean
  /** Optional leading icon or symbol rendered inside the start edge. */
  leadingIcon?: React.ReactNode
  /** Optional trailing icon or control rendered inside the end edge. */
  trailingIcon?: React.ReactNode
  /** Optional classes for the outer wrapper when adornments are present. */
  containerClassName?: string
}

const INPUT_SIZE_CLASSES: Record<NonNullable<InputProps["inputSize"]>, string> = {
  sm: "h-9 px-2.5 text-xs",
  default: "h-11 px-3 text-base md:text-sm",
  lg: "h-12 px-3.5 text-base",
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type,
      inputSize = "default",
      numeric = false,
      invalid = false,
      leadingIcon,
      trailingIcon,
      containerClassName,
      disabled,
      "aria-invalid": ariaInvalid,
      ...props
    },
    ref
  ) => {
    const isInvalid = Boolean(
      invalid || (ariaInvalid !== undefined && ariaInvalid !== false && ariaInvalid !== "false")
    )
    const resolvedAriaInvalid = invalid ? true : ariaInvalid
    const hasLeading = leadingIcon !== undefined && leadingIcon !== null
    const hasTrailing = trailingIcon !== undefined && trailingIcon !== null

    const inputElement = (
      <InputPrimitive
        ref={ref}
        type={type}
        disabled={disabled}
        aria-invalid={resolvedAriaInvalid}
        data-slot="input"
        data-invalid={isInvalid ? "" : undefined}
        className={cn(
          "w-full min-w-0 rounded-lg border border-input bg-background text-foreground transition-colors duration-150 outline-none",
          "file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          "placeholder:text-muted-foreground",
          "focus-visible:outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-[color-mix(in_srgb,var(--ring)_25%,transparent)]",
          "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-[color-mix(in_srgb,var(--destructive)_22%,transparent)]",
          "dark:bg-card dark:aria-invalid:border-destructive dark:aria-invalid:ring-[color-mix(in_srgb,var(--destructive)_30%,transparent)]",
          INPUT_SIZE_CLASSES[inputSize],
          numeric && "font-mono tabular-nums",
          hasLeading && (inputSize === "sm" ? "ps-8" : "ps-10"),
          hasTrailing && (inputSize === "sm" ? "pe-8" : "pe-10"),
          className
        )}
        {...props}
      />
    )

    if (!hasLeading && !hasTrailing) {
      return inputElement
    }

    return (
      <div
        data-slot="input-wrapper"
        className={cn("relative flex w-full items-center", containerClassName)}
      >
        {hasLeading && (
          <span
            data-slot="input-leading"
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute start-3 flex items-center justify-center text-muted-foreground [&_svg]:size-4",
              inputSize === "sm" && "start-2.5 [&_svg]:size-3.5",
              disabled && "opacity-50"
            )}
          >
            {leadingIcon}
          </span>
        )}
        {inputElement}
        {hasTrailing && (
          <span
            data-slot="input-trailing"
            className={cn(
              "absolute end-3 flex items-center justify-center text-muted-foreground [&_svg]:size-4",
              inputSize === "sm" && "end-2.5 [&_svg]:size-3.5",
              disabled && "opacity-50"
            )}
          >
            {trailingIcon}
          </span>
        )}
      </div>
    )
  }
)

Input.displayName = "Input"

export { Input }
