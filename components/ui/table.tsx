"use client"

import * as React from "react"

import { cn } from "@/lib/utils"

export type TableProps = React.ComponentProps<"table"> & {
  containerClassName?: string
}

const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, containerClassName, ...props }, ref) => {
    const scrollContainerRef = React.useRef<HTMLDivElement>(null)
    const [scrollState, setScrollState] = React.useState({
      canScrollLeft: false,
      canScrollRight: false,
    })

    const updateScrollState = React.useCallback(() => {
      const el = scrollContainerRef.current
      if (!el) return

      const maxScrollLeft = el.scrollWidth - el.clientWidth
      const canScrollLeft = el.scrollLeft > 1
      const canScrollRight = maxScrollLeft > 1 && el.scrollLeft < maxScrollLeft - 1

      setScrollState((prev) =>
        prev.canScrollLeft === canScrollLeft &&
        prev.canScrollRight === canScrollRight
          ? prev
          : { canScrollLeft, canScrollRight }
      )
    }, [])

    React.useEffect(() => {
      const el = scrollContainerRef.current
      if (!el) return

      updateScrollState()

      if (typeof ResizeObserver === "undefined") {
        window.addEventListener("resize", updateScrollState)
        return () => window.removeEventListener("resize", updateScrollState)
      }

      const observer = new ResizeObserver(updateScrollState)
      observer.observe(el)
      return () => observer.disconnect()
    }, [updateScrollState])

    return (
      <div
        data-slot="table-wrapper"
        data-scroll-left={scrollState.canScrollLeft ? "" : undefined}
        data-scroll-right={scrollState.canScrollRight ? "" : undefined}
        className="relative w-full"
      >
        <div
          ref={scrollContainerRef}
          data-slot="table-container"
          onScroll={updateScrollState}
          className={cn("relative w-full overflow-x-auto", containerClassName)}
        >
          <table
            ref={ref}
            data-slot="table"
            className={cn("w-full caption-bottom text-sm", className)}
            {...props}
          />
        </div>
        {scrollState.canScrollLeft && (
          <div
            aria-hidden="true"
            data-slot="table-scroll-cue-left"
            className="pointer-events-none absolute inset-y-0 left-0 z-20 w-6 bg-gradient-to-r from-card/95 to-transparent"
          />
        )}
        {scrollState.canScrollRight && (
          <div
            aria-hidden="true"
            data-slot="table-scroll-cue-right"
            className="pointer-events-none absolute inset-y-0 right-0 z-20 w-6 bg-gradient-to-l from-card/95 to-transparent"
          />
        )}
      </div>
    )
  }
)
Table.displayName = "Table"

export type TableHeaderProps = React.ComponentProps<"thead"> & {
  sticky?: boolean
}

const TableHeader = React.forwardRef<HTMLTableSectionElement, TableHeaderProps>(
  ({ className, sticky = true, ...props }, ref) => {
    return (
      <thead
        ref={ref}
        data-slot="table-header"
        data-sticky={sticky ? "" : undefined}
        className={cn(
          "[&_tr]:border-b [&_tr]:border-border [&_tr]:hover:bg-transparent",
          sticky &&
            "sticky top-0 z-10 bg-muted/90 backdrop-blur-sm supports-[backdrop-filter]:bg-muted/75",
          className
        )}
        {...props}
      />
    )
  }
)
TableHeader.displayName = "TableHeader"

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentProps<"tbody">
>(({ className, ...props }, ref) => {
  return (
    <tbody
      ref={ref}
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
})
TableBody.displayName = "TableBody"

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.ComponentProps<"tfoot">
>(({ className, ...props }, ref) => {
  return (
    <tfoot
      ref={ref}
      data-slot="table-footer"
      className={cn(
        "border-t border-border bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
})
TableFooter.displayName = "TableFooter"

const TableRow = React.forwardRef<HTMLTableRowElement, React.ComponentProps<"tr">>(
  ({ className, ...props }, ref) => {
    return (
      <tr
        ref={ref}
        data-slot="table-row"
        className={cn(
          "border-b border-border transition-colors duration-150 hover:bg-muted/50 has-[[aria-expanded=true]]:bg-muted/50 data-[state=selected]:bg-muted/80 motion-reduce:transition-none",
          className
        )}
        {...props}
      />
    )
  }
)
TableRow.displayName = "TableRow"

export type TableHeadProps = React.ComponentProps<"th"> & {
  numeric?: boolean
}

const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadProps>(
  ({ className, numeric = false, ...props }, ref) => {
    return (
      <th
        ref={ref}
        data-slot="table-head"
        data-numeric={numeric ? "" : undefined}
        className={cn(
          "h-11 px-3 text-left align-middle text-xs font-semibold tracking-wide text-foreground whitespace-nowrap select-none [&:has([role=checkbox])]:pr-0",
          numeric && "text-right tabular-nums",
          className
        )}
        {...props}
      />
    )
  }
)
TableHead.displayName = "TableHead"

export type TableCellProps = React.ComponentProps<"td"> & {
  numeric?: boolean
}

const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(
  ({ className, numeric = false, ...props }, ref) => {
    return (
      <td
        ref={ref}
        data-slot="table-cell"
        data-numeric={numeric ? "" : undefined}
        className={cn(
          "px-3 py-3 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
          numeric && "text-right tabular-nums",
          className
        )}
        {...props}
      />
    )
  }
)
TableCell.displayName = "TableCell"

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.ComponentProps<"caption">
>(({ className, ...props }, ref) => {
  return (
    <caption
      ref={ref}
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
})
TableCaption.displayName = "TableCaption"

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
