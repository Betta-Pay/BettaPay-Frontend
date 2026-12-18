import * as React from "react"
import { cn } from "@/lib/utils"
import {
  SelectTrigger,
  SelectContent,
} from "@/components/ui/select"

const AuthSelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectTrigger>,
  React.ComponentProps<typeof SelectTrigger>
>(({ className, size = "default", ...props }, ref) => (
  <SelectTrigger
    ref={ref}
    size={size}
    className={cn("w-full", className)}
    {...props}
  />
))
AuthSelectTrigger.displayName = "AuthSelectTrigger"

function AuthSelectContent({
  className,
  ...props
}: React.ComponentProps<typeof SelectContent>) {
  return (
    <SelectContent
      className={cn(className)}
      {...props}
    />
  )
}

export { AuthSelectTrigger, AuthSelectContent }
