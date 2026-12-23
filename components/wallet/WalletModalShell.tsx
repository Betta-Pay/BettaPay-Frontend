"use client";

import type { ReactNode } from 'react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui';

interface WalletModalShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  description: string;
  children: ReactNode;
  /** Footer actions. Defaults to a single Cancel button. */
  footer?: ReactNode;
}

/**
 * Dialog frame shared by the wallet modal, its lazy-load fallback, and its
 * error state, so swapping one for another never shifts the layout.
 */
export function WalletModalShell({
  open,
  onOpenChange,
  description,
  children,
  footer,
}: WalletModalShellProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card text-card-foreground sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect Wallet</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-[9rem] flex-col justify-center">{children}</div>
        <DialogFooter>
          {footer ?? (
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
