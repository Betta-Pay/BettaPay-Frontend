import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "../popover"

describe("Popover component", () => {
  it("opens on trigger click with elevation, padding, and semantic title/description", async () => {
    const user = userEvent.setup()

    render(
      <Popover>
        <PopoverTrigger render={<button type="button">Settlement info</button>} />
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>Settlement window</PopoverTitle>
            <PopoverDescription>Payouts clear within 24 hours.</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    )

    expect(screen.queryByText("Settlement window")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Settlement info" }))

    const title = await screen.findByText("Settlement window")
    const content = title.closest('[data-slot="popover-content"]')
    expect(content).toHaveClass("shadow-popover", "p-4", "border-border")
    expect(screen.getByText("Payouts clear within 24 hours.")).toBeInTheDocument()
  })
})
