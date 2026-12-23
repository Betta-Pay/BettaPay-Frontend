"use client";

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { WalletModalShell } from './WalletModalShell';

interface WalletModalErrorBoundaryProps {
  children: ReactNode;
  onRetry?: () => void;
  open?: boolean;
  /**
   * Pass this when the boundary wraps the whole modal: the error then renders
   * in its own dialog. Without it the error card renders in place, for use
   * inside a dialog that is already open.
   */
  onOpenChange?: (open: boolean) => void;
}

interface WalletModalErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class WalletModalErrorBoundary extends Component<
  WalletModalErrorBoundaryProps,
  WalletModalErrorBoundaryState
> {
  constructor(props: WalletModalErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): WalletModalErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('WalletModalErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const { open = false, onOpenChange } = this.props;

    const message = (
      <div role="alert" className="flex w-full flex-col items-center gap-3 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl border border-status-down-border bg-status-down-bg text-status-down">
          <AlertTriangle className="size-6" aria-hidden="true" />
        </span>
        <p className="text-sm font-semibold text-card-foreground">
          Failed to connect wallet or load session.
        </p>
        {this.state.error?.message && (
          <p className="max-h-24 w-full overflow-y-auto break-words rounded-lg border border-border bg-muted px-3 py-2 font-mono text-xs text-card-foreground">
            {this.state.error.message}
          </p>
        )}
      </div>
    );

    const retryButton = (
      <Button type="button" onClick={this.handleRetry}>
        <RefreshCw aria-hidden="true" />
        Retry Connection
      </Button>
    );

    if (!onOpenChange) {
      return (
        <div className="flex w-full flex-col items-center gap-4">
          {message}
          {retryButton}
        </div>
      );
    }

    return (
      <WalletModalShell
        open={open}
        onOpenChange={onOpenChange}
        description="Something went wrong while opening the wallet options."
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            {retryButton}
          </>
        }
      >
        {message}
      </WalletModalShell>
    );
  }
}
