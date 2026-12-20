import * as React from "react"
import { cn } from "@/lib/utils"
import { Label, type LabelProps } from "@/components/ui"

const AuthLabel = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className, ...props }, ref) => (
    <Label
      ref={ref}
      className={cn(className)}
      {...props}
    />
  )
)
AuthLabel.displayName = "AuthLabel"

export { AuthLabel, type LabelProps as AuthLabelProps }
