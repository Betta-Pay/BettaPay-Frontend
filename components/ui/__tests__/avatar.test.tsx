import React from "react"
import { render, screen } from "@testing-library/react"
import { Avatar, AvatarFallback, AvatarImage } from "../avatar"

describe("Avatar component", () => {
  it("renders fallback initials centered with responsive text scaling for small avatars", () => {
    render(
      <Avatar size="sm" data-testid="avatar-root">
        <AvatarFallback data-testid="avatar-fallback">JD</AvatarFallback>
      </Avatar>
    )

    const fallback = screen.getByTestId("avatar-fallback")
    expect(fallback).toBeInTheDocument()
    expect(fallback.textContent).toBe("JD")
    expect(fallback.className).toContain("leading-none")
    expect(fallback.className).toContain("group-data-[size=sm]/avatar:text-[10px]")
    expect(fallback.className).toContain("bg-secondary")
    expect(fallback.className).toContain("text-secondary-foreground")
  })

  it("renders default and large avatar fallbacks correctly", () => {
    render(
      <Avatar size="lg" data-testid="avatar-root-lg">
        <AvatarFallback data-testid="avatar-fallback-lg">AB</AvatarFallback>
      </Avatar>
    )

    const fallback = screen.getByTestId("avatar-fallback-lg")
    expect(fallback).toBeInTheDocument()
    expect(fallback.className).toContain("group-data-[size=lg]/avatar:text-base")
  })

  it("skips rendering empty image sources so fallback initials remain intact", () => {
    render(
      <Avatar data-testid="avatar-empty-src">
        <AvatarImage src="   " alt="Merchant" />
        <AvatarFallback>BP</AvatarFallback>
      </Avatar>
    )

    expect(screen.queryByRole("img")).not.toBeInTheDocument()
    expect(screen.getByText("BP")).toBeInTheDocument()
  })
})
