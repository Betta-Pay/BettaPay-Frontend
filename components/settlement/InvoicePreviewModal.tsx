"use client";

import { Loader2, FileDown } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Button,
} from '@/components/ui';
import { StatusBadge } from '@/components/shared';
import type { ApiSettlement } from '@/lib/api/hooks';
import {
  buildInvoiceNumber,
  computeSettlementFees,
  formatUsdc,
  formatNgn,
  type InvoiceMerchant,
} from '@/lib/utils/pdf';

export type InvoicePreviewData =
  | { kind: 'single'; settlement: ApiSettlement }
  | { kind: 'batch'; settlements: ApiSettlement[] };

interface InvoicePreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: InvoicePreviewData | null;
  merchant: InvoiceMerchant;
  isDownloading: boolean;
  onDownload: () => void;
}

function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(
    new Date(dateString)
  );
}

/** Visual facsimile of a single settlement invoice, mirrors `renderInvoicePage` in `lib/utils/pdf.ts`. */
function SingleInvoicePreview({
  settlement,
  merchant,
}: {
  settlement: ApiSettlement;
  merchant: InvoiceMerchant;
}) {
  const fees = computeSettlementFees(settlement.amountUsdc);
  const rate =
    settlement.amountNgn && settlement.amountUsdc > 0 ? settlement.amountNgn / settlement.amountUsdc : null;

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 text-sm shadow-xs print:border-border print:shadow-none">
      <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-heading text-lg font-bold text-primary">BettaPay</p>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {merchant.businessName || 'Merchant'}
          </p>
          <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {merchant.email && <p className="truncate">{merchant.email}</p>}
            {merchant.address && <p>{merchant.address}</p>}
            {merchant.registrationNumber && <p>Reg. No.: {merchant.registrationNumber}</p>}
          </div>
        </div>
        <div className="sm:text-right shrink-0">
          <p className="text-xs font-bold uppercase tracking-wider text-foreground">SETTLEMENT INVOICE</p>
          <p className="mt-0.5 text-xs font-mono tabular-nums text-muted-foreground">{buildInvoiceNumber(settlement.id)}</p>
          <p className="text-xs text-muted-foreground tabular-nums">{formatDate(settlement.createdAt)}</p>
          <div className="mt-2 sm:flex sm:justify-end">
            <StatusBadge status={settlement.status as 'completed' | 'pending' | 'failed'} />
          </div>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 py-4 text-xs">
        <dt className="text-muted-foreground">Settlement ID</dt>
        <dd className="text-right font-mono tabular-nums text-foreground truncate">{settlement.id}</dd>
        <dt className="text-muted-foreground">Bank</dt>
        <dd className="text-right font-medium text-foreground">{settlement.bankName ?? '—'}</dd>
        <dt className="text-muted-foreground">Account Number</dt>
        <dd className="text-right font-mono tabular-nums text-foreground">{settlement.accountNumber ?? '—'}</dd>
        <dt className="text-muted-foreground">Exchange Rate</dt>
        <dd className="text-right font-medium tabular-nums text-foreground">
          {rate ? `NGN ${rate.toLocaleString('en-NG', { maximumFractionDigits: 2 })} / USDC` : '—'}
        </dd>
        <dt className="text-muted-foreground">Transaction Hash</dt>
        <dd className="truncate text-right font-mono text-foreground">{settlement.txHash ?? '—'}</dd>
      </dl>

      <div className="space-y-2 border-t border-border/60 pt-4 text-xs">
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Gross settlement amount</span>
          <span className="font-medium tabular-nums text-foreground">{formatUsdc(fees.gross)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Platform fee</span>
          <span className="font-medium tabular-nums text-foreground">- {formatUsdc(fees.fee)}</span>
        </div>
        <div className="flex justify-between gap-4 border-t border-border/40 pt-2 font-semibold">
          <span className="text-foreground">Net settlement (USDC)</span>
          <span className="tabular-nums text-foreground">{formatUsdc(fees.net)}</span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/50 p-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">TOTAL PAID OUT</span>
        <span className="text-base font-bold tabular-nums text-foreground">
          {settlement.amountNgn != null ? formatNgn(settlement.amountNgn) : formatUsdc(fees.net)}
        </span>
      </div>
    </div>
  );
}

/** Compact list preview for a batch download — one row per invoice. */
function BatchInvoicePreview({ settlements }: { settlements: ApiSettlement[] }) {
  const totalNet = settlements.reduce((sum, s) => sum + computeSettlementFees(s.amountUsdc).net, 0);

  return (
    <div className="rounded-xl border border-border bg-card shadow-xs overflow-hidden">
      <div className="max-h-64 overflow-y-auto divide-y divide-border/50">
        {settlements.map((s) => (
          <div key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
            <div className="min-w-0">
              <p className="font-mono font-medium tabular-nums text-foreground">{buildInvoiceNumber(s.id)}</p>
              <p className="text-muted-foreground tabular-nums">{formatDate(s.createdAt)}</p>
            </div>
            <span className="shrink-0 font-semibold tabular-nums text-foreground">
              {formatUsdc(computeSettlementFees(s.amountUsdc).net)}
            </span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-border/60 bg-muted/40 px-3.5 py-3">
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {settlements.length} invoice{settlements.length === 1 ? '' : 's'}
        </span>
        <span className="text-sm font-bold tabular-nums text-foreground">{formatUsdc(totalNet)}</span>
      </div>
    </div>
  );
}

/** Preview modal shown before an invoice PDF is generated (issue #790). */
export function InvoicePreviewModal({
  open,
  onOpenChange,
  data,
  merchant,
  isDownloading,
  onDownload,
}: InvoicePreviewModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90dvh] flex flex-col gap-4 p-4 sm:p-6">
        <DialogHeader className="shrink-0">
          <DialogTitle>Invoice Preview</DialogTitle>
          <DialogDescription>
            Review the invoice details below before downloading the PDF.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
          {data?.kind === 'single' && (
            <SingleInvoicePreview settlement={data.settlement} merchant={merchant} />
          )}
          {data?.kind === 'batch' && <BatchInvoicePreview settlements={data.settlements} />}
        </div>

        <Button
          className="w-full shrink-0 bg-foreground text-background hover:bg-foreground/90"
          onClick={onDownload}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
              Generating PDF...
            </>
          ) : (
            <>
              <FileDown className="mr-2 size-4" aria-hidden="true" />
              {data?.kind === 'batch' ? 'Download All' : 'Download PDF'}
            </>
          )}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
