"use client"

import { useEffect, useState } from "react"
import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

/**
 * Below this width the fixed `MobileBottomNav` is on screen, so bottom-anchored
 * toasts sit on top of the primary navigation (issue #733). Matches the `sm`
 * breakpoint the rest of the app shell switches at.
 */
const MOBILE_VIEWPORT_QUERY = "(max-width: 639px)"

/**
 * Height of the sticky app header (`Topbar` is `h-16`). A top-anchored toast
 * would otherwise cover the header and its menu button, trading one obscured
 * control for another, so mobile toasts are pushed clear of it.
 */
const HEADER_OFFSET_REM = 4

/**
 * Sonner applies `--mobile-offset-*` instead of `--offset-*` below 600px, so the
 * mobile offset has to be passed as `mobileOffset` as well or it is ignored on
 * exactly the small phones this fix targets.
 */
const MOBILE_OFFSET = {
  top: `calc(${HEADER_OFFSET_REM}rem + env(safe-area-inset-top) + 0.5rem)`,
}

/**
 * Track whether the viewport is narrow enough to show the bottom navigation.
 *
 * Sonner has no responsive `position` prop, so the breakpoint is resolved here.
 * State starts `false` and is corrected in an effect: reading `matchMedia`
 * during render would produce a server/client mismatch, and toasts are only ever
 * triggered by a user action long after mount, so nothing is ever seen in the
 * wrong position.
 */
function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return
    }

    const mq = window.matchMedia(MOBILE_VIEWPORT_QUERY)
    setIsMobile(mq.matches)

    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches)

    if (mq.addEventListener) {
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    } else if (mq.addListener) {
      mq.addListener(onChange)
      return () => mq.removeListener(onChange)
    }
  }, [])

  return isMobile
}

const Toaster = ({
  position,
  offset,
  mobileOffset,
  closeButton = true,
  style,
  toastOptions,
  icons,
  ...props
}: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const isMobileViewport = useIsMobileViewport()

  const resolvedPosition = position ?? (isMobileViewport ? "top-center" : "bottom-right")
  const isTopPosition = resolvedPosition.startsWith("top")
  const defaultMobileOffset = isMobileViewport && isTopPosition ? MOBILE_OFFSET : undefined

  const themeStyle: React.CSSProperties = {
    "--normal-bg": "var(--popover)",
    "--normal-text": "var(--popover-foreground)",
    "--normal-border": "var(--border)",
    "--success-bg": "var(--status-ok-bg)",
    "--success-text": "var(--status-ok-fg)",
    "--success-border": "var(--status-ok-border)",
    "--warning-bg": "var(--status-warn-bg)",
    "--warning-text": "var(--status-warn-fg)",
    "--warning-border": "var(--status-warn-border)",
    "--error-bg": "var(--status-down-bg)",
    "--error-text": "var(--status-down-fg)",
    "--error-border": "var(--status-down-border)",
    "--info-bg": "var(--status-info-bg)",
    "--info-text": "var(--status-info-fg)",
    "--info-border": "var(--status-info-border)",
    "--border-radius": "var(--radius)",
    ...style,
  } as React.CSSProperties

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      closeButton={closeButton}
      // Keep toasts off the mobile bottom nav, but preserve the desktop
      // bottom-right default. A caller-supplied `position` still wins.
      position={resolvedPosition}
      offset={offset ?? defaultMobileOffset}
      mobileOffset={mobileOffset ?? defaultMobileOffset}
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-status-ok" aria-hidden="true" />
        ),
        info: (
          <InfoIcon className="size-4 text-status-info" aria-hidden="true" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-status-warn" aria-hidden="true" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-status-down" aria-hidden="true" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin text-primary" aria-hidden="true" />
        ),
        ...icons,
      }}
      style={themeStyle}
      toastOptions={{
        ...toastOptions,
        classNames: {
          toast:
            "cn-toast group relative flex w-full items-start gap-3 rounded-xl border border-border bg-popover p-4 pr-10 text-sm text-popover-foreground shadow-dropdown",
          title: "text-sm font-semibold leading-snug tracking-tight",
          description: "text-xs leading-relaxed opacity-90",
          icon: "mt-0.5 shrink-0",
          default: "border-border bg-popover text-popover-foreground",
          success: "!border-status-ok-border !bg-status-ok-bg !text-status-ok",
          warning: "!border-status-warn-border !bg-status-warn-bg !text-status-warn",
          error: "!border-status-down-border !bg-status-down-bg !text-status-down",
          info: "!border-status-info-border !bg-status-info-bg !text-status-info",
          loading: "border-border bg-popover text-popover-foreground",
          actionButton:
            "!rounded-lg !bg-primary !px-3 !py-1.5 !text-xs !font-semibold !text-primary-foreground hover:!bg-primary/90 !transition-colors",
          cancelButton:
            "!rounded-lg !border !border-border !bg-secondary !px-3 !py-1.5 !text-xs !font-medium !text-secondary-foreground hover:!bg-muted !transition-colors",
          closeButton:
            "!left-auto !right-2.5 !top-2.5 !transform-none !size-6 !rounded-md !border !border-border !bg-card/95 !text-muted-foreground hover:!bg-muted hover:!text-foreground focus-visible:!outline-none focus-visible:!ring-2 focus-visible:!ring-ring !shadow-none !transition-colors",
          ...toastOptions?.classNames,
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
