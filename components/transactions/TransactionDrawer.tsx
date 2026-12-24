"use client";

import { useState, useEffect, useRef, useCallback } from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X, ExternalLink } from 'lucide-react';
import type { ApiPayment } from '@/lib/api/hooks';
import { Button, buttonVariants } from '@/components/ui/button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { CurrencyDisplay } from '@/components/shared/CurrencyDisplay';
import { formatDate, formatFiat, formatRate } from '@/lib/utils/format';
import { getStellarExplorerTxUrl } from '@/lib/utils/explorer';
import { useWalletStore } from '@/lib/store/walletStore';
import { cn } from '@/lib/utils';
import { CopyButton } from './CopyButton';
import {
  DetailList,
  DetailRow,
  DetailSection,
  ExplorerIconLink,
  HashValue,
} from './DetailLayout';
import { PayloadInspector } from './PayloadInspector';
import { SorobanInvocationSection } from './SorobanInvocationSection';
import { TransactionTimeline } from './TransactionTimeline';
import { useSorobanInvocation } from './useSorobanInvocation';

interface TransactionDrawerProps {
  transaction: ApiPayment | null;
  isOpen: boolean;
  onClose: () => void;
  settlementBatchHref?: string;
}

const EmptySection = ({ message }: { message: string }) => (
  <p className="rounded-xl border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
    {message}
  </p>
);

export const TransactionDrawer = ({ transaction, isOpen, onClose, settlementBatchHref }: TransactionDrawerProps) => {
  // Retain the last transaction while the closing slide-out animation plays,
  // since the parent clears `transaction` at the same moment it closes.
  const [tx, setTx] = useState<ApiPayment | null>(transaction);
  // Three separate primitive selectors, not one selector returning a new
  // object each call — zustand v5's useStore doesn't memoize the selector
  // result itself, so an object-returning selector fails React's
  // useSyncExternalStore consistency check and infinite-loops the moment
  // this component actually mounts (pre-existing bug, never caught because
  // every other test mocked TransactionDrawer out entirely).
  const network = useWalletStore((s) => s.network);
  const isSigning = useWalletStore((s) => s.isSigning);
  const walletConnectPending = useWalletStore((s) => s.walletConnectPending);

  // Keyed on the retained `tx` so the section survives the closing animation.
  const soroban = useSorobanInvocation(tx?.txHash, network);

  // History / focus management refs
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const hasPushedRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (transaction) setTx(transaction);
  }, [transaction]);

  // Push history state when opening, handle popstate (browser back), focus, and explicit Esc.
  useEffect(() => {
    if (!isOpen) return;

    // Save the element that triggered the drawer so focus can be restored on close.
    triggerRef.current = document.activeElement as HTMLElement | null;

    // Move focus into the drawer on next frame (after portal mounts).
    const raf = requestAnimationFrame(() => {
      const el = popupRef.current;
      if (!el) return;
      const focusable = el.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      (focusable ?? el).focus();
    });

    // History integration: push a state so browser back closes the drawer.
    if (typeof window !== 'undefined' && window.history) {
      try {
        window.history.pushState({ transactionDrawerOpen: true }, '');
        hasPushedRef.current = true;
      } catch {
        // pushState can throw in some iframe / test environments — ignore.
      }
    }

    const handlePopState = () => {
      if (hasPushedRef.current) {
        hasPushedRef.current = false;
        const t = triggerRef.current;
        // Restore focus after the drawer unmounts / closes.
        requestAnimationFrame(() => t?.focus?.());
        onCloseRef.current();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        // Explicit Esc path: if we pushed history, go back to keep history consistent.
        if (hasPushedRef.current) {
          hasPushedRef.current = false;
          try {
            if (typeof window !== 'undefined' && window.history.state?.transactionDrawerOpen) {
              window.history.back();
            }
          } catch {}
        }
        const t = triggerRef.current;
        requestAnimationFrame(() => t?.focus?.());
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, transaction?.id]);

  const handleClose = useCallback(() => {
    if (hasPushedRef.current && typeof window !== 'undefined') {
      hasPushedRef.current = false;
      try {
        if (window.history.state?.transactionDrawerOpen) {
          window.history.back();
        }
      } catch {}
    }
    const t = triggerRef.current;
    requestAnimationFrame(() => t?.focus?.());
    onCloseRef.current();
  }, []);

  // Restore focus when isOpen becomes false (e.g., parent closed directly).
  useEffect(() => {
    if (!isOpen && triggerRef.current) {
      const t = triggerRef.current;
      const shouldRestore =
        document.activeElement === document.body ||
        popupRef.current?.contains(document.activeElement);
      if (shouldRestore) {
        requestAnimationFrame(() => t?.focus?.());
      }
      const id = setTimeout(() => {
        // Keep the ref until the close animation completes.
        if (!hasPushedRef.current) triggerRef.current = null;
      }, 350);
      return () => clearTimeout(id);
    }
  }, [isOpen]);

  if (!tx) return null;

  const dash = '—';
  const explorerUrl = tx.txHash ? getStellarExplorerTxUrl(tx.txHash, network) : null;

  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogPrimitive.Portal>
        {/* Backdrop – clicking it closes the drawer (handled by base-ui, funnelled through handleClose) */}
        <DialogPrimitive.Backdrop
          className={cn(
            'fixed inset-0 z-50 bg-black/40',
            'transition-opacity duration-300 ease-out',
            'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0',
            'motion-reduce:transition-none'
          )}
        />
        <DialogPrimitive.Popup
          ref={popupRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Transaction details"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.preventDefault();
              handleClose();
            } else if (e.key === 'Tab') {
              if (!popupRef.current) return;
              const focusableElements = popupRef.current.querySelectorAll<HTMLElement>(
                'button, [href], input, select, textarea, [tabindex]:not([tabindex=\"-1\"])'
              );
              const focusable = Array.from(focusableElements).filter(
                (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true'
              );
              if (focusable.length === 0) return;
              
              const first = focusable[0];
              const last = focusable[focusable.length - 1];

              if (e.shiftKey) {
                if (document.activeElement === first || document.activeElement === popupRef.current) {
                  e.preventDefault();
                  last.focus();
                }
              } else {
                if (document.activeElement === last || document.activeElement === popupRef.current) {
                  e.preventDefault();
                  first.focus();
                }
              }
            }
          }}
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col bg-background shadow-xl outline-none',
            'border-border sm:border-l sm:w-[440px] sm:max-w-[440px]',
            // Slide in/out from the right using base-ui's transition data attributes.
            'translate-x-0 transition-transform duration-300 ease-out',
            'data-[starting-style]:translate-x-full data-[ending-style]:translate-x-full',
            'motion-reduce:transition-none'
          )}
        >
          {/* Header: ID, status badge, close */}
          <div className="flex items-start justify-between gap-3 border-b border-border bg-card p-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogPrimitive.Title className="font-heading text-lg font-semibold leading-snug">
                  Transaction Details
                </DialogPrimitive.Title>
                <StatusBadge status={tx.status} />
              </div>
              <div className="flex min-w-0 items-center gap-1">
                <span
                  className="truncate font-mono text-xs tabular-nums text-muted-foreground"
                  title={tx.id}
                >
                  {tx.id}
                </span>
                <CopyButton value={tx.id} label="Transaction ID" />
              </div>
            </div>
            <DialogPrimitive.Close
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mr-1.5 -mt-1.5 text-muted-foreground hover:text-foreground"
                  aria-label="Close transaction details"
                  disabled={isSigning || walletConnectPending}
                />
              }
            >
              <X className="size-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-6 overflow-y-auto overscroll-contain p-4">
            {/* Amount summary */}
            <div className="rounded-2xl border border-border bg-card p-5 text-center shadow-card">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Total Amount
              </p>
              <CurrencyDisplay
                amount={tx.amountUsdc}
                currency="USDC"
                className="mt-1 block text-3xl font-bold text-foreground"
              />
              {tx.amountNgn != null && (
                <p className="mt-1 text-sm font-medium tabular-nums text-muted-foreground">
                  ≈ {formatFiat(tx.amountNgn, 'NGN')}
                </p>
              )}
            </div>

            <DetailSection title="Status">
              <TransactionTimeline transaction={tx} />
            </DetailSection>

            {/* Basic Info */}
            <DetailSection title="Basic Info">
              <DetailList>
                <DetailRow label="Source">{tx.source ?? dash}</DetailRow>
                <DetailRow label="Date">{formatDate(tx.createdAt)}</DetailRow>
              </DetailList>
            </DetailSection>

            {/* Payment Details */}
            <DetailSection title="Payment Details">
              <DetailList>
                <DetailRow label="Amount (USDC)">
                  <CurrencyDisplay amount={tx.amountUsdc} currency="USDC" />
                </DetailRow>
                <DetailRow label="Amount (NGN)">
                  <CurrencyDisplay amount={tx.amountNgn} currency="NGN" showDecimals={false} />
                </DetailRow>
                <DetailRow label="FX Rate">
                  {tx.fxRate != null ? `${formatRate(tx.fxRate, 'NGN')} / USDC` : dash}
                </DetailRow>
                <DetailRow label="Payer Address" copyValue={tx.payerAddress}>
                  <HashValue value={tx.payerAddress} />
                </DetailRow>
                <DetailRow label="Tx Hash" copyValue={tx.txHash}>
                  <HashValue value={tx.txHash} />
                  {explorerUrl && <ExplorerIconLink href={explorerUrl} />}
                </DetailRow>
              </DetailList>
            </DetailSection>

            {/* Settlement Info */}
            <DetailSection title="Settlement Info">
              <DetailList>
                <DetailRow label="Merchant ID" copyValue={tx.merchantId}>
                  <HashValue value={tx.merchantId} />
                </DetailRow>
                {tx.stellarOpId && (
                  <DetailRow label="Stellar Op ID" copyValue={tx.stellarOpId}>
                    <span className="font-mono text-xs">{tx.stellarOpId}</span>
                  </DetailRow>
                )}
              </DetailList>
              {!tx.stellarOpId && (
                <EmptySection message="Settlement details will appear once funds are settled." />
              )}
            </DetailSection>

            {tx.settlementBatch && (
              <DetailSection title="Settlement Batch">
                <DetailList>
                  <DetailRow label="Batch ID" copyValue={tx.settlementBatch.id}>
                    {settlementBatchHref ? (
                      <a
                        className="rounded font-mono text-xs underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        href={settlementBatchHref}
                      >
                        {tx.settlementBatch.id}
                      </a>
                    ) : (
                      <span className="font-mono text-xs">{tx.settlementBatch.id}</span>
                    )}
                  </DetailRow>
                  <DetailRow label="Batch status">
                    <StatusBadge status={tx.settlementBatch.status.replace(/_/g, ' ')} />
                  </DetailRow>
                  <DetailRow label="Payments">{tx.settlementBatch.paymentCount}</DetailRow>
                  <DetailRow label="Batch total">
                    <CurrencyDisplay amount={tx.settlementBatch.amountUsdc} currency="USDC" />
                  </DetailRow>
                  <DetailRow label="Created">{formatDate(tx.settlementBatch.createdAt)}</DetailRow>
                </DetailList>
              </DetailSection>
            )}

            {tx.feeSnapshot && (
              <DetailSection title="Fee Snapshot">
                <DetailList>
                  <DetailRow label="Fee rate">{tx.feeSnapshot.feeBps} bps</DetailRow>
                  <DetailRow label="Fee">
                    <CurrencyDisplay amount={tx.feeSnapshot.feeAmountUsdc} currency="USDC" />
                  </DetailRow>
                  <DetailRow label="Net amount">
                    <CurrencyDisplay amount={tx.feeSnapshot.netAmountUsdc} currency="USDC" />
                  </DetailRow>
                  {tx.feeSnapshot.source && (
                    <DetailRow label="Rule source">{tx.feeSnapshot.source}</DetailRow>
                  )}
                </DetailList>
              </DetailSection>
            )}

            {/* Only present for Soroban transactions (issue #793) */}
            {soroban && <SorobanInvocationSection key={tx.id} {...soroban} />}

            {/* Webhook Logs */}
            <DetailSection title="Webhook Logs">
              <EmptySection message="No webhook events recorded for this transaction." />
            </DetailSection>

            {/* Raw Payload */}
            <DetailSection title="Raw Payload">
              <PayloadInspector
                key={tx.id}
                label="Transaction record"
                views={[{ format: 'JSON', content: JSON.stringify(tx, null, 2) }]}
              />
            </DetailSection>
          </div>

          {/* Footer: link to full detail */}
          <div className="border-t border-border bg-card p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            {explorerUrl ? (
              <a
                href={explorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants(), 'w-full font-semibold')}
              >
                View full details on Explorer
                <ExternalLink aria-hidden="true" />
              </a>
            ) : (
              <Button className="w-full" variant="outline" disabled>
                No on-chain record available
              </Button>
            )}
          </div>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
