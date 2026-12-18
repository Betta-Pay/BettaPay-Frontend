import React from "react"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../select"

describe("Select component", () => {
  it("renders trigger with correct flex alignment, border tokens, and Input-matched height", () => {
    render(
      <Select value="option1">
        <SelectTrigger data-testid="select-trigger">
          <SelectValue placeholder="Select an option" />
        </SelectTrigger>
      </Select>
    )

    const trigger = screen.getByTestId("select-trigger")
    expect(trigger).toBeInTheDocument()
    expect(trigger).toHaveClass("flex", "items-center", "justify-between", "h-11", "border-input")
  })

  it("supports sm and lg trigger sizes and invalid state", () => {
    const { rerender } = render(
      <Select value="option1">
        <SelectTrigger size="sm" invalid data-testid="select-trigger">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
      </Select>
    )

    const trigger = screen.getByTestId("select-trigger")
    expect(trigger).toHaveClass("h-9", "aria-invalid:border-destructive")
    expect(trigger).toHaveAttribute("aria-invalid", "true")

    rerender(
      <Select value="option1">
        <SelectTrigger size="lg" data-testid="select-trigger">
          <SelectValue placeholder="Select" />
        </SelectTrigger>
      </Select>
    )
    expect(trigger).toHaveClass("h-12")
  })

  it("opens options and allows keyboard selection", async () => {
    const user = userEvent.setup()
    const onValueChange = jest.fn()

    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Currency">
          <SelectValue placeholder="Choose asset" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="USDC">USDC</SelectItem>
          <SelectItem value="XLM">XLM</SelectItem>
        </SelectContent>
      </Select>
    )

    const trigger = screen.getByRole("combobox", { name: "Currency" })
    await user.click(trigger)

    expect(await screen.findByText("USDC")).toBeInTheDocument()
    expect(screen.getByText("XLM")).toBeInTheDocument()

    await user.click(screen.getByText("XLM"))
    expect(onValueChange).toHaveBeenCalledWith("XLM", expect.anything())
  })
})
