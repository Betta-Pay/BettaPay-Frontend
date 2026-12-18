import * as React from "react"
import { cn } from "@/lib/utils"
import { Input, type InputProps } from "@/components/ui"

const AuthInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => (
    <Input
      ref={ref}
      className={cn(className)}
      {...props}
    />
  )
)
AuthInput.displayName = "AuthInput"

export { AuthInput, type InputProps as AuthInputProps }
