"use client";

import React, { useEffect, useRef, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button, buttonVariants } from '@/components/ui';
import { Download, ExternalLink, Share2 } from 'lucide-react';
import { Transaction } from '@/lib/mock/transactions';
import { formatDate, formatFiat, isSupportedFiatCurrency } from '@/lib/utils/format';
import { CurrencyDisplay } from '@/components/shared';
import { StatusBadge } from '@/components/shared';
import { getStellarExplorerTxUrl } from '@/lib/utils/explorer';
import { useWalletStore } from '@/lib/store/walletStore';
import { useNotify } from '@/lib/hooks/useNotify';
import { usePayment, type ApiPayment } from '@/lib/api/hooks';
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

interface TransactionDetailProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
}

/** Currency fields both the mock `Transaction` and `ApiPayment` shapes provide. */
type FiatMetadata = {
  amountNgn?: number | null;
  fiatCurrency?: string | null;
  fiatAmount?: number | null;
};

/** BettaPay settles in NGN unless a transaction says otherwise. */
const DEFAULT_FIAT_CURRENCY = 'NGN';

/**
 * Resolve the fiat approximation to display from the transaction's own
 * metadata, so no currency symbol is hardcoded in the markup (issue #750).
 *
 * `fiatAmount` is only trusted when `fiatCurrency` is a valid ISO 4217 code and
 * the two arrive together. Otherwise `amountNgn` is the only amount we can label
 * without inventing a conversion, so it stays NGN — rendering a non-NGN symbol
 * against a naira amount would silently misstate the transaction value.
 */
const resolveSettlementFiat = (transaction: FiatMetadata) => {
  const { fiatAmount, fiatCurrency } = transaction;
  const hasFiatPair =
    typeof fiatAmount === 'number' &&
    Number.isFinite(fiatAmount) &&
    isSupportedFiatCurrency(fiatCurrency);

  if (hasFiatPair) {
    return {
      amount: fiatAmount as number,
      currency: (fiatCurrency as string).trim().toUpperCase(),
    };
  }

  return { amount: transaction.amountNgn ?? 0, currency: DEFAULT_FIAT_CURRENCY };
};

export const TransactionDetail: React.FC<TransactionDetailProps> = ({
  transaction,
  isOpen,
  onClose,
}) => {
  const { info } = useNotify();
  const network = useWalletStore((s) => s.network);

  // History / focus management
  const triggerRef = useRef<HTMLElement | null>(null);
  const hasPushedRef = useRef(false);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Push history, manage focus, and handle browser back / Esc explicitly.
  useEffect(() => {
    if (!isOpen) return;

    triggerRef.current = document.activeElement as HTMLElement | null;

    const raf = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
      if (!el) return;
      const focusable = el.querySelector<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      (focusable ?? el).focus();
    });

    if (typeof window !== 'undefined' && window.history) {
      try {
        window.history.pushState({ transactionDetailOpen: true }, '');
        hasPushedRef.current = true;
      } catch {}
    }

    const handlePopState = () => {
      if (hasPushedRef.current) {
        hasPushedRef.current = false;
        const t = triggerRef.current;
        requestAnimationFrame(() => t?.focus?.());
        onCloseRef.current();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (hasPushedRef.current) {
          hasPushedRef.current = false;
          try {
            if (typeof window !== 'undefined' && window.history.state?.transactionDetailOpen) {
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
  }, [isOpen]);

  const handleClose = useCallback(() => {
    if (hasPushedRef.current && typeof window !== 'undefined') {
      hasPushedRef.current = false;
      try {
        if (window.history.state?.transactionDetailOpen) {
          window.history.back();
        }
      } catch {}
    }
    const t = triggerRef.current;
    requestAnimationFrame(() => t?.focus?.());
    onCloseRef.current();
  }, []);

  // Restore focus when closed via other means (e.g., backdrop click that bypassed handleClose).
  useEffect(() => {
    if (!isOpen && triggerRef.current) {
      const t = triggerRef.current;
      const active = document.activeElement;
      const dialogEl = document.querySelector('[data-slot="dialog-content"]');
      const shouldRestore =
        active === document.body || (dialogEl?.contains(active) ?? false);
      if (shouldRestore) {
        requestAnimationFrame(() => t?.focus?.());
      }
      const id = setTimeout(() => {
        if (!hasPushedRef.current) triggerRef.current = null;
      }, 350);
      return () => clearTimeout(id);
    }
  }, [isOpen]);

  const { data: fetchedTransaction } = usePayment(transaction?.id ?? null);
  const displayTransaction: Transaction | ApiPayment | null = fetchedTransaction ?? transaction;
  const soroban = useSorobanInvocation(displayTransaction?.txHash, network);

  if (!displayTransaction) return null;

  const settlementFiat = resolveSettlementFiat(displayTransaction);
  // The API and mock shapes name their creation time differently.
  const createdAt =
    'createdAt' in displayTransaction ? displayTransaction.createdAt : displayTransaction.timestamp;
  const explorerUrl = displayTransaction.txHash
    ? getStellarExplorerTxUrl(displayTransaction.txHash, network)
    : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent
        className="sm:max-w-md"
        aria-label="Transaction details"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.preventDefault();
            handleClose();
          }
        }}
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle>Transaction Details</DialogTitle>
            <StatusBadge status={displayTransaction.status} />
          </div>
        </DialogHeader>

        <div className="space-y-6">
          {/* Amount Summary */}
          <div className="rounded-2xl border border-border bg-card p-5 text-center shadow-card">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Amount
            </p>
            <CurrencyDisplay
              amount={displayTransaction.amountUsdc}
              currency="USDC"
              className="mt-1 block text-3xl font-bold text-foreground"
            />
            <p className="mt-1 text-sm font-medium tabular-nums text-muted-foreground">
              ≈ {formatFiat(settlementFiat.amount, settlementFiat.currency)}
            </p>
          </div>

          <DetailSection title="Status">
            <TransactionTimeline transaction={{ ...displayTransaction, createdAt }} />
          </DetailSection>

          <DetailSection title="Payment">
            <DetailList>
              <DetailRow label="Transaction hash" copyValue={displayTransaction.txHash}>
                <HashValue value={displayTransaction.txHash} />
                {explorerUrl && <ExplorerIconLink href={explorerUrl} />}
              </DetailRow>
              <DetailRow label="Stellar operation ID" copyValue={displayTransaction.stellarOpId}>
                <span className="font-mono text-xs">{displayTransaction.stellarOpId || '—'}</span>
              </DetailRow>
              <DetailRow label="Payer address" copyValue={displayTransaction.payerAddress}>
                <HashValue value={displayTransaction.payerAddress} />
              </DetailRow>
              <DetailRow label="Source">{displayTransaction.source ?? '—'}</DetailRow>
              <DetailRow label="Date">{createdAt ? formatDate(createdAt) : '—'}</DetailRow>
            </DetailList>
          </DetailSection>

          {soroban && <SorobanInvocationSection key={displayTransaction.id} {...soroban} />}

          <PayloadInspector
            key={`record-${displayTransaction.id}`}
            label="Transaction record"
            views={[{ format: 'JSON', content: JSON.stringify(displayTransaction, null, 2) }]}
          />
        </div>

        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 sm:flex-none"
              onClick={() => info('Receipt generation coming soon')}
            >
              <Download aria-hidden="true" /> Receipt
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Share transaction"
              onClick={() => info('Share functionality coming soon')}
            >
              <Share2 aria-hidden="true" />
            </Button>
          </div>
          {explorerUrl ? (
            <a
              href={explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants()}
            >
              View in Explorer <ExternalLink aria-hidden="true" />
            </a>
          ) : (
            <Button variant="outline" disabled>
              No on-chain record available
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
