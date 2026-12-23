"use client";

import { Loader2 } from 'lucide-react';
import { useWalletStore, type WalletState } from '@/lib/store/walletStore';
import { WalletModalShell } from './WalletModalShell';

export function WalletModalFallback() {
  const open = useWalletStore((s: WalletState) => s.walletModalOpen);
  const onOpenChange = useWalletStore((s: WalletState) => s.setWalletModalOpen);

  if (!open) return null;

  return (
    <WalletModalShell
      open={open}
      onOpenChange={onOpenChange}
      description="Choose a wallet to continue with BettaPay."
    >
      <div
        role="status"
        className="flex flex-col items-center gap-3 text-center text-sm text-muted-foreground"
      >
        <Loader2
          className="size-8 animate-spin text-primary motion-reduce:animate-none"
          aria-hidden="true"
        />
        Loading wallet options…
      </div>
    </WalletModalShell>
  );
}
