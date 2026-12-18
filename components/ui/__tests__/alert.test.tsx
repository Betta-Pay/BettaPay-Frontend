import React from "react"
import { render, screen } from "@testing-library/react"
import { Alert, AlertTitle, AlertDescription } from "../alert"

describe("Alert component", () => {
  it("renders success variant with audited --status-ok-* palette tokens", () => {
    render(
      <Alert variant="success" data-testid="success-alert">
        <AlertTitle>Success</AlertTitle>
        <AlertDescription>Operation completed successfully.</AlertDescription>
      </Alert>
    )

    const alert = screen.getByTestId("success-alert")
    expect(alert).toBeInTheDocument()
    expect(alert).toHaveAttribute("role", "status")
    expect(alert).toHaveClass(
      "bg-status-ok-bg",
      "text-status-ok",
      "border-status-ok-border"
    )
  })

  it("renders warning and pending variants with audited --status-warn-* palette tokens", () => {
    const { rerender } = render(
      <Alert variant="warning" data-testid="warning-alert">
        <AlertTitle>Warning</AlertTitle>
        <AlertDescription>Please proceed with caution.</AlertDescription>
      </Alert>
    )

    const alert = screen.getByTestId("warning-alert")
    expect(alert).toHaveClass(
      "bg-status-warn-bg",
      "text-status-warn",
      "border-status-warn-border"
    )

    rerender(
      <Alert variant="pending" data-testid="warning-alert">
        <AlertTitle>Pending</AlertTitle>
        <AlertDescription>Awaiting ledger confirmation.</AlertDescription>
      </Alert>
    )

    expect(alert).toHaveClass(
      "bg-status-warn-bg",
      "text-status-warn",
      "border-status-warn-border"
    )
  })

  it("renders error, destructive, and info variants with semantic status tokens", () => {
    const { rerender } = render(
      <Alert variant="error" data-testid="status-alert">
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>Settlement rejected.</AlertDescription>
      </Alert>
    )

    const alert = screen.getByTestId("status-alert")
    expect(alert).toHaveAttribute("role", "alert")
    expect(alert).toHaveClass(
      "bg-status-down-bg",
      "text-status-down",
      "border-status-down-border"
    )

    rerender(
      <Alert variant="destructive" data-testid="status-alert">
        <AlertTitle>Destructive</AlertTitle>
        <AlertDescription>Action blocked.</AlertDescription>
      </Alert>
    )
    expect(alert).toHaveAttribute("role", "alert")
    expect(alert).toHaveClass(
      "bg-status-down-bg",
      "text-status-down",
      "border-status-down-border"
    )

    rerender(
      <Alert variant="info" data-testid="status-alert">
        <AlertTitle>Info</AlertTitle>
        <AlertDescription>Maintenance scheduled.</AlertDescription>
      </Alert>
    )
    expect(alert).toHaveAttribute("role", "status")
    expect(alert).toHaveClass(
      "bg-status-info-bg",
      "text-status-info",
      "border-status-info-border"
    )
  })
})
