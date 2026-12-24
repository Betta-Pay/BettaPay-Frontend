"use client";

import * as React from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export const OFFLINE_MESSAGE = "Internet connection required";

export interface NetworkTooltipProps {
  children: React.ReactNode;
  /** Whether to show the tooltip (e.g. when the wrapped control is disabled). */
  show?: boolean;
  /** Convenience inverse of `show` for network-aware callers (`!isOnline`). */
  isOnline?: boolean;
  /** Tooltip explanation displayed on hover, keyboard focus, or touch tap. */
  message?: string;
  /** Optional id applied to the tooltip popup for `aria-describedby` wiring. */
  id?: string;
  /** Preferred tooltip placement relative to the trigger. */
  side?: "top" | "right" | "bottom" | "left";
  /** Optional classes for the focusable trigger wrapper. */
  className?: string;
}

/**
 * Conditionally wraps a disabled or gated control in an accessible,
 * touch-friendly Tooltip.
 *
 * HTML `disabled` buttons suppress pointer and focus events, so when active
 * this wraps the child in a focusable `<span>` trigger that supports hover,
 * keyboard (`Tab`, `Enter`/`Space` toggle, `Escape` dismiss), and touch taps
 * with outside-tap dismissal. When inactive, children render directly with
 * zero wrapper overhead.
 */
export function NetworkTooltip({
  children,
  show,
  isOnline,
  message = OFFLINE_MESSAGE,
  id,
  side = "top",
  className,
}: NetworkTooltipProps) {
  const generatedId = React.useId();
  const tooltipId = id ?? generatedId;
  const shouldShow = show ?? (isOnline !== undefined ? !isOnline : false);

  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLSpanElement>(null);
  const pointerTypeRef = React.useRef<string>("");

  React.useEffect(() => {
    if (!shouldShow) {
      setOpen(false);
    }
  }, [shouldShow]);

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDownOutside = (event: PointerEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDownOutside);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDownOutside);
    };
  }, [open]);

  if (!shouldShow) {
    return <>{children}</>;
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLSpanElement>) => {
    pointerTypeRef.current = event.pointerType ?? "";
  };

  const handleClick = () => {
    if (pointerTypeRef.current === "touch" || pointerTypeRef.current === "") {
      setOpen((prev) => !prev);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
    if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen((prev) => !prev);
    }
  };

  return (
    <TooltipProvider delay={150}>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          render={
            <span
              ref={triggerRef}
              tabIndex={0}
              aria-label={message}
              aria-describedby={open ? tooltipId : undefined}
              data-testid="network-tooltip-trigger"
              onPointerDown={handlePointerDown}
              onClick={handleClick}
              onKeyDown={handleKeyDown}
              className={cn(
                "inline-flex items-center touch-manipulation rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                className
              )}
            />
          }
        >
          {children}
        </TooltipTrigger>
        <TooltipContent
          id={tooltipId}
          side={side}
          data-testid="network-tooltip-content"
        >
          {message}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
