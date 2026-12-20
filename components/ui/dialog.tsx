"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog"

import { cn } from "@/lib/utils"
import { Button } from "./button"
import { useAppTranslation } from '@/lib/i18n/useAppTranslation'
import { XIcon } from "lucide-react"

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Backdrop>,
  DialogPrimitive.Backdrop.Props
>(({ className, ...props }, ref) => {
  return (
    <DialogPrimitive.Backdrop
      ref={ref}
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-slate-950/50 transition-opacity duration-200 dark:bg-black/65",
        "supports-[backdrop-filter]:backdrop-blur-sm",
        "data-[open]:animate-in data-[open]:fade-in-0 data-[closed]:animate-out data-[closed]:fade-out-0",
        "motion-reduce:animate-none motion-reduce:transition-none",
        className
      )}
      {...props}
    />
  )
})
DialogOverlay.displayName = "DialogOverlay"

export type DialogContentProps = DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  closeLabel?: string;
  variant?: "modal" | "drawer";
};

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Popup>,
  DialogContentProps
>(({
  className,
  children,
  showCloseButton = true,
  closeLabel,
  variant = "modal",
  ...props
}, ref) => {
  const { t } = useAppTranslation();
  const resolvedCloseLabel = closeLabel ?? t("common.close");
  const isDrawer = variant === "drawer";

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        ref={ref}
        data-slot="dialog-content"
        data-variant={variant}
        className={cn(
          "group/dialog-content fixed z-50 flex w-full flex-col gap-4 border border-border bg-popover text-sm text-popover-foreground shadow-surface-xl outline-none duration-200 [--dialog-padding:1.25rem] p-[var(--dialog-padding)] sm:[--dialog-padding:1.5rem] motion-reduce:animate-none motion-reduce:transition-none",
          "focus-visible:outline-none",
          isDrawer
            ? cn(
                "inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-2xl rounded-b-none border-b-0 pb-[calc(var(--dialog-padding)+env(safe-area-inset-bottom))]",
                "data-[open]:animate-in data-[open]:fade-in-0 data-[open]:slide-in-from-bottom-6 data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:slide-out-to-bottom-6",
                "sm:inset-y-0 sm:right-0 sm:left-auto sm:top-0 sm:bottom-0 sm:h-full sm:max-h-none sm:max-w-md sm:rounded-none sm:rounded-l-2xl sm:border-t sm:border-r-0 sm:pb-[var(--dialog-padding)]",
                "sm:data-[open]:slide-in-from-bottom-0 sm:data-[open]:slide-in-from-right sm:data-[closed]:slide-out-to-bottom-0 sm:data-[closed]:slide-out-to-right"
              )
            : cn(
                "bottom-0 left-1/2 max-h-[90dvh] -translate-x-1/2 overflow-y-auto rounded-t-2xl rounded-b-none border-b-0 pb-[calc(var(--dialog-padding)+env(safe-area-inset-bottom))]",
                "data-[open]:animate-in data-[open]:fade-in-0 data-[open]:slide-in-from-bottom-4 data-[closed]:animate-out data-[closed]:fade-out-0 data-[closed]:slide-out-to-bottom-4",
                "sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border-b sm:pb-[var(--dialog-padding)]",
                "sm:data-[open]:slide-in-from-bottom-0 sm:data-[open]:zoom-in-95 sm:data-[closed]:slide-out-to-bottom-0 sm:data-[closed]:zoom-out-95"
              ),
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={resolvedCloseLabel}
                className="absolute top-3 right-3 size-11 min-h-[44px] min-w-[44px] rounded-lg text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover"
              />
            }
          >
            <XIcon aria-hidden="true" className="size-4" />
            <span className="sr-only">{resolvedCloseLabel}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
})
DialogContent.displayName = "DialogContent"

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pe-12 text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  closeLabel,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean;
  closeLabel?: string;
}) {
  const { t } = useAppTranslation();
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "-mx-[var(--dialog-padding)] -mb-[var(--dialog-padding)] mt-auto flex flex-col-reverse gap-2 border-t border-border bg-muted/50 px-[var(--dialog-padding)] py-4 sm:flex-row sm:justify-end",
        "group-data-[variant=modal]/dialog-content:sm:rounded-b-2xl group-data-[variant=drawer]/dialog-content:sm:rounded-bl-2xl",
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button type="button" variant="outline" />}>
          {closeLabel ?? t('common.close')}
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-lg leading-snug font-semibold tracking-tight",
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm leading-relaxed text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-foreground",
        className
      )}
      {...props}
    />
  )
}

function Drawer({ ...props }: DialogPrimitive.Root.Props) {
  return <Dialog {...props} />
}

function DrawerTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogTrigger {...props} />
}

function DrawerPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPortal {...props} />
}

function DrawerClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogClose {...props} />
}

function DrawerOverlay({
  ...props
}: React.ComponentProps<typeof DialogOverlay>) {
  return <DialogOverlay {...props} />
}

function DrawerContent({
  variant = "drawer",
  ...props
}: DialogContentProps) {
  return <DialogContent variant={variant} {...props} />
}

function DrawerHeader({ ...props }: React.ComponentProps<"div">) {
  return <DialogHeader {...props} />
}

function DrawerBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-body"
      className={cn("flex-1 overflow-y-auto py-1", className)}
      {...props}
    />
  )
}

function DrawerFooter({ ...props }: React.ComponentProps<typeof DialogFooter>) {
  return <DialogFooter {...props} />
}

function DrawerTitle({ ...props }: DialogPrimitive.Title.Props) {
  return <DialogTitle {...props} />
}

function DrawerDescription({
  ...props
}: DialogPrimitive.Description.Props) {
  return <DialogDescription {...props} />
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger,
}
