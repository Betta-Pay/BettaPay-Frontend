import { fireEvent, render, screen } from "@testing-library/react";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../table";

describe("Table primitive", () => {
  it("renders sticky header, high-contrast header text, row hover, and numeric tabular-nums cells", () => {
    const { container } = render(
      <Table>
        <TableCaption>Recent settlements</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead>Reference</TableHead>
            <TableHead numeric>Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow data-state="selected">
            <TableCell>TX-101</TableCell>
            <TableCell numeric>1,250.00</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    const header = container.querySelector('[data-slot="table-header"]');
    const amountHead = screen.getByRole("columnheader", { name: "Amount" });
    const amountCell = screen.getByRole("cell", { name: "1,250.00" });
    const selectedRow = amountCell.closest("tr");

    expect(header).toHaveAttribute("data-sticky", "");
    expect(header).toHaveClass("sticky", "top-0", "bg-muted/90");
    expect(amountHead).toHaveClass("text-foreground", "text-right", "tabular-nums");
    expect(amountCell).toHaveClass("text-right", "tabular-nums");
    expect(amountCell).toHaveAttribute("data-numeric", "");
    expect(selectedRow).toHaveClass(
      "border-border",
      "hover:bg-muted/50",
      "data-[state=selected]:bg-muted/80",
      "motion-reduce:transition-none"
    );
  });

  it("renders horizontal scroll shadow cues when table overflows horizontally", () => {
    const { container } = render(
      <Table>
        <TableHeader sticky={false}>
          <TableRow>
            <TableHead>Column</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Value</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    );

    const header = container.querySelector('[data-slot="table-header"]');
    expect(header).not.toHaveAttribute("data-sticky");

    const scrollContainer = container.querySelector(
      '[data-slot="table-container"]'
    ) as HTMLElement;

    Object.defineProperty(scrollContainer, "scrollWidth", {
      configurable: true,
      value: 800,
    });
    Object.defineProperty(scrollContainer, "clientWidth", {
      configurable: true,
      value: 400,
    });
    Object.defineProperty(scrollContainer, "scrollLeft", {
      configurable: true,
      writable: true,
      value: 0,
    });

    fireEvent.scroll(scrollContainer);

    expect(
      container.querySelector('[data-slot="table-scroll-cue-left"]')
    ).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="table-scroll-cue-right"]')
    ).toBeInTheDocument();

    scrollContainer.scrollLeft = 100;
    fireEvent.scroll(scrollContainer);

    expect(
      container.querySelector('[data-slot="table-scroll-cue-left"]')
    ).toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="table-scroll-cue-right"]')
    ).toBeInTheDocument();

    scrollContainer.scrollLeft = 400;
    fireEvent.scroll(scrollContainer);

    expect(
      container.querySelector('[data-slot="table-scroll-cue-left"]')
    ).toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="table-scroll-cue-right"]')
    ).not.toBeInTheDocument();
  });
});
