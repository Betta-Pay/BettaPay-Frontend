import * as React from "react"
import { cn } from "@/lib/utils"
import { Button, type ButtonProps } from "@/components/ui"

const AuthButton = React.forwardRef<
  React.ComponentRef<typeof Button>,
  ButtonProps
>(({ className, variant = "default", size = "default", ...props }, ref) => (
  <Button
    ref={ref}
    variant={variant}
    size={size}
    className={cn("w-full font-semibold scroll-mb-52", className)}
    {...props}
  />
))
AuthButton.displayName = "AuthButton"

export { AuthButton, type ButtonProps as AuthButtonProps }
