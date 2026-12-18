import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "../dialog";

describe("Dialog and Drawer primitives", () => {
  it("renders modal with standardized padding, backdrop blur, and 44x44 close button", async () => {
    const user = userEvent.setup();

    render(
      <Dialog>
        <DialogTrigger render={<button type="button">Open modal</button>} />
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm settlement</DialogTitle>
            <DialogDescription>Funds will settle to your Stellar account.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button type="button">Confirm</button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );

    await user.click(screen.getByRole("button", { name: "Open modal" }));

    const title = await screen.findByText("Confirm settlement");
    const content = title.closest('[data-slot="dialog-content"]');
    const overlay = document.querySelector('[data-slot="dialog-overlay"]');
    const closeBtn = screen.getByRole("button", { name: /close/i });

    expect(content).toHaveAttribute("data-variant", "modal");
    expect(content).toHaveClass(
      "p-[var(--dialog-padding)]",
      "rounded-t-2xl",
      "sm:rounded-2xl",
      "motion-reduce:animate-none"
    );
    expect(overlay).toHaveClass(
      "supports-[backdrop-filter]:backdrop-blur-sm",
      "motion-reduce:animate-none"
    );
    expect(closeBtn).toHaveClass(
      "size-11",
      "min-h-[44px]",
      "min-w-[44px]",
      "focus-visible:ring-2",
      "focus-visible:ring-ring"
    );
  });

  it("renders slide-over Drawer variant with responsive bottom-sheet and right slide-over classes", async () => {
    const user = userEvent.setup();

    render(
      <Drawer>
        <DrawerTrigger render={<button type="button">Open drawer</button>} />
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Payment details</DrawerTitle>
            <DrawerDescription>Inspect full transaction metadata.</DrawerDescription>
          </DrawerHeader>
          <DrawerBody>Drawer body content</DrawerBody>
          <DrawerFooter showCloseButton />
        </DrawerContent>
      </Drawer>
    );

    await user.click(screen.getByRole("button", { name: "Open drawer" }));

    const title = await screen.findByText("Payment details");
    const content = title.closest('[data-slot="dialog-content"]');
    const body = screen.getByText("Drawer body content");

    expect(content).toHaveAttribute("data-variant", "drawer");
    expect(content).toHaveClass(
      "bottom-0",
      "rounded-t-2xl",
      "sm:right-0",
      "sm:h-full",
      "sm:max-w-md",
      "sm:rounded-l-2xl"
    );
    expect(body).toHaveAttribute("data-slot", "drawer-body");
  });
});
