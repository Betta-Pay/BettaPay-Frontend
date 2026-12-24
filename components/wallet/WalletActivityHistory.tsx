"use client";

import { memo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui';
import { CopyAddress, EmptyState } from '@/components/shared';
import { ArrowUpRight, ArrowDownLeft, Inbox, RefreshCcw, ExternalLink, Loader2, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getStellarExplorerTxUrl } from '@/lib/utils/explorer';
import { useTransactionHistory, type StellarPayment } from '@/lib/hooks/useTransactionHistory';
import { useWalletStore } from '@/lib/store/walletStore';
import { useAuthStore } from '@/lib/store/authStore';

export type WalletTx = StellarPayment;

// Keeps full Stellar precision (7 decimals) so dust amounts never read as 0.00.
const amountFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 7,
});

const WalletActivityItem = memo(function WalletActivityItem({ tx }: { tx: WalletTx }) {
  const network = useWalletStore((s) => s.network);
  const isReceive = tx.type === 'receive';
  const DirectionIcon = isReceive ? ArrowDownLeft : ArrowUpRight;

  // Mobile stacks the address under the title; from `lg` up every row shares the
  // same fixed-width trailing columns so amounts line up down the list.
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted lg:grid-cols-[auto_minmax(0,1fr)_auto_12rem_2.75rem]">
      <div
        className={cn(
          'flex size-9 items-center justify-center rounded-xl border',
          isReceive
            ? 'border-status-ok-border bg-status-ok-bg text-status-ok'
            : 'border-status-neutral-border bg-status-neutral-bg text-status-neutral',
        )}
        aria-hidden="true"
      >
        <DirectionIcon className="size-4" />
      </div>

      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {isReceive ? 'Payment received' : 'Payment sent'}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={isReceive ? 'success' : 'neutral'}>
            {isReceive ? 'Incoming' : 'Outgoing'}
          </Badge>
          <span className="text-xs text-muted-foreground" title={tx.formattedDate}>
            {tx.timestamp}
          </span>
        </div>
      </div>

      <div className="col-start-2 row-start-2 flex min-w-0 items-center gap-1.5 lg:col-start-3 lg:row-start-1">
        {tx.counterparty ? (
          <>
            <span className="w-8 shrink-0 text-xs text-muted-foreground">
              {isReceive ? 'From' : 'To'}
            </span>
            <CopyAddress address={tx.counterparty} className="min-h-[44px] lg:min-h-9 lg:text-xs" />
          </>
        ) : null}
      </div>

      <p
        className={cn(
          'col-start-3 row-start-1 min-w-0 max-w-[9rem] break-words text-right text-sm font-semibold tabular-nums lg:col-start-4 lg:max-w-none',
          isReceive ? 'text-status-ok' : 'text-foreground',
        )}
      >
        {isReceive ? '+' : '-'}
        {amountFormatter.format(tx.amount)} {tx.assetCode}
      </p>

      {tx.txHash && (
        <a
          href={getStellarExplorerTxUrl(tx.txHash, network)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="View transaction on Stellar Explorer"
          className="col-start-3 row-start-2 inline-flex size-11 items-center justify-center justify-self-end rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:col-start-5 lg:row-start-1"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      )}
    </div>
  );
});

export function WalletActivityHistory() {
  // Single source of truth: the wallet store. The address is no longer drilled
  // in from the page (issue #761). Mock/preview sessions are keyed by the
  // merchant's own Stellar public key, so it stays as the fallback used when no
  // wallet is connected.
  const storeAddress = useWalletStore((s) => s.address);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const activeAddress = storeAddress || userId || null;
  const {
    transactions,
    loading,
    error,
    refetch,
    loadMore,
    hasNextPage,
    isFetchingNextPage,
  } = useTransactionHistory(20, activeAddress);
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: transactions.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 72,
    overscan: 5,
  });

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div>
          <CardTitle className="text-base font-semibold text-foreground">Wallet Activity</CardTitle>
          <CardDescription>Recent on-chain Stellar transactions</CardDescription>
        </div>
        <Button
          variant="ghost"
          aria-label="Refresh transactions"
          onClick={refetch}
          disabled={loading || !activeAddress}
          className="shrink-0 px-3 text-xs text-muted-foreground"
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <RefreshCcw className="size-3.5" aria-hidden="true" />
          )}
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {!activeAddress ? (
          <EmptyState
            icon={Wallet}
            title="Wallet not connected"
            description="Connect your Stellar wallet or provide an account address to view live on-chain activity."
          />
        ) : loading && transactions.length === 0 ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center gap-2 py-10 text-center"
          >
            <Loader2
              className="size-6 animate-spin text-primary motion-reduce:animate-none"
              aria-hidden="true"
            />
            <p className="text-xs text-muted-foreground">Fetching on-chain transactions from Horizon...</p>
          </div>
        ) : error && transactions.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Failed to load transactions"
            description={error}
            action={{ label: "Retry", onClick: refetch }}
          />
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="No wallet activity yet"
            description="On-chain transactions will appear here once your wallet receives or sends payments."
          />
        ) : (
          <div className="space-y-3">
            <div
              ref={parentRef}
              role="region"
              aria-label="Wallet transactions"
              tabIndex={0}
              className="max-h-[420px] overflow-y-auto rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div
                role="list"
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => (
                  <div
                    key={transactions[virtualRow.index]?.id ?? virtualRow.key}
                    role="listitem"
                    ref={virtualizer.measureElement}
                    data-index={virtualRow.index}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${virtualRow.start}px)`,
                    }}
                  >
                    <WalletActivityItem tx={transactions[virtualRow.index]} />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
              {error && (
                <p className="text-center text-xs text-destructive" role="alert">
                  {error}
                </p>
              )}
              {hasNextPage ? (
                <Button
                  variant="outline"
                  className="w-full sm:w-auto"
                  onClick={() => { void loadMore(); }}
                  disabled={isFetchingNextPage}
                  aria-label="Load more wallet transactions"
                >
                  {isFetchingNextPage ? (
                    <>
                      <Loader2
                        className="size-4 animate-spin motion-reduce:animate-none"
                        aria-hidden="true"
                      />
                      Loading more…
                    </>
                  ) : (
                    'Load more'
                  )}
                </Button>
              ) : (
                <p
                  className="text-xs text-muted-foreground"
                  data-testid="wallet-activity-end"
                  role="status"
                >
                  End of transaction history
                </p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
