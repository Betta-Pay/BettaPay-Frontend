"use client";

import dynamic from 'next/dynamic';
import { QRCodeSVG } from 'qrcode.react';
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Badge, Button, buttonVariants } from "@/components/ui";
import { Skeleton } from "@/components/ui";
import {
  Copy,
  ExternalLink,
  RefreshCcw,
  Wallet,
  Globe,
  QrCode,
  LogOut,
  Check,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/shared";
import { useNotify } from "@/lib/hooks/useNotify";
import { useAuthStore } from "@/lib/store/authStore";
import { useWalletStore } from "@/lib/store/walletStore";
import { getStellarExplorerAccountUrl } from "@/lib/utils/explorer";
import { formatNumber } from "@/lib/utils/format";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui";
import { AccountPicker } from "@/components/wallet/AccountPicker";

const WalletActivityHistory = dynamic(() => import('@/components/wallet/WalletActivityHistory').then(m => ({ default: m.WalletActivityHistory })), {
  loading: () => <Skeleton className="h-64 rounded-xl" />,
});

const NETWORK_LABELS: Record<string, string> = {
  testnet: "Testnet",
  public: "Mainnet",
  futurenet: "Futurenet",
};

/** Full Stellar precision (7 decimals) so dust never reads as 0.00. */
const formatBalance = (balance: string) =>
  formatNumber(parseFloat(balance), undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 7,
  });

export default function WalletPage() {
  const { user } = useAuthStore();
  const {
    address: walletAddress,
    isConnected,
    connector,
    balances,
    isUnfunded,
    loading,
    isReconnecting,
    error,
    network,
    connect,
    disconnect,
    setNetwork,
    refreshBalances
  } = useWalletStore();

  const { success, error: notifyError } = useNotify();
  const [balancesError, setBalancesError] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const isWalletLinked = Boolean(walletAddress || isConnected);
  const address = walletAddress ?? (isConnected ? user?.id : "") ?? "";
  const shortAddress = address ? `${address.substring(0, 8)}...${address.slice(-6)}` : "";

  useEffect(() => {
    if (address && isWalletLinked) {
      Promise.resolve(refreshBalances()).catch((err) => {
        notifyError(err instanceof Error ? err.message : "Failed to load balances");
      });
    }
  }, [address, isWalletLinked, refreshBalances, notifyError]);

  const handleConnectFreighter = async () => {
    try {
      await connect('freighter');
      success("Freighter wallet connected successfully");
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Failed to connect Freighter");
    }
  };

  const handleCopy = useCallback(async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
      success("Address copied to clipboard");
    } catch {
      notifyError("Failed to copy address");
    }
  }, [address, success, notifyError]);

  const handleRefresh = useCallback(async () => {
    try {
      await Promise.resolve(refreshBalances());
      const currentError = useWalletStore.getState().error;
      if (currentError) {
        notifyError(currentError);
      } else {
        setBalancesError(false);
        success("Balances updated");
      }
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Failed to refresh balances");
    }
  }, [refreshBalances, success, notifyError]);

  const handleNetworkChange = useCallback(
    async (nextNetwork: 'testnet' | 'public' | 'futurenet') => {
      if (nextNetwork === network) return;
      const prevNetwork = network;

      try {
        if (isConnected && connector === 'freighter') {
          const { isFreighterAvailable } = await import('@/lib/stellar/freighter');
          const available = await isFreighterAvailable();
          if (!available) {
            throw new Error(
              'Freighter wallet is locked or unavailable. Please unlock Freighter to switch networks.'
            );
          }
        }

        setNetwork(nextNetwork);
        await Promise.resolve(refreshBalances());
        const currentError = useWalletStore.getState().error;
        if (currentError) {
          throw new Error(currentError);
        }
        success(
          `Switched to ${NETWORK_LABELS[nextNetwork]}`
        );
      } catch (err) {
        setNetwork(prevNetwork);
        const msg = err instanceof Error ? err.message : 'Network switch failed';
        notifyError(msg);
      }
    },
    [network, isConnected, connector, setNetwork, refreshBalances, success, notifyError]
  );

  const primaryBalance = useMemo(() => {
    if (balances.length === 0) return null;
    
    const USDC_priority = balances.find((b) => b.assetCode === 'USDC');
    if (USDC_priority) return USDC_priority;
    
    const USDT_priority = balances.find((b) => b.assetCode === 'USDT');
    if (USDT_priority) return USDT_priority;
    
    return balances.reduce(
      (max, b) => parseFloat(b.balance) > parseFloat(max.balance) ? b : max,
      balances[0]
    );
  }, [balances]);

  const activeBalanceError = error || (balancesError ? "Failed to load wallet balances from Horizon" : null);

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Stellar Wallet
          </p>
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">My Wallet</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your non-custodial Stellar wallet for receiving crypto payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Network Switcher */}
          <Select
            value={network}
            onValueChange={(val) => val && handleNetworkChange(val as 'testnet' | 'public' | 'futurenet')}
          >
            <SelectTrigger aria-label="Stellar network" className="w-[150px] bg-card">
              <Globe className="size-4 text-muted-foreground" aria-hidden="true" />
              <SelectValue>{NETWORK_LABELS[network] ?? network}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="testnet">Testnet</SelectItem>
              <SelectItem value="public">Mainnet</SelectItem>
              <SelectItem value="futurenet">Futurenet</SelectItem>
            </SelectContent>
          </Select>

          {/* Freighter Connect / Disconnect */}
          {isConnected ? (
            <Button variant="destructive" onClick={disconnect}>
              <LogOut aria-hidden="true" /> Disconnect
            </Button>
          ) : (
            <Button onClick={handleConnectFreighter} className="font-semibold">
              <Wallet aria-hidden="true" /> Connect Freighter
            </Button>
          )}

          <Button variant="ghost" onClick={() => setBalancesError(true)}>
            Simulate Error
          </Button>
        </div>
      </div>

      {/* Horizon Balance Error Retryable Warning Banner */}
      {activeBalanceError && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-status-warn-border bg-status-warn-bg text-status-warn"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="size-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Horizon balance refresh failed</p>
              <p className="mt-0.5 text-xs">
                {activeBalanceError}. Displayed balances may be stale or unavailable.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={loading}
            className="self-start border-status-warn-border bg-card font-semibold text-status-warn hover:bg-background hover:text-status-warn sm:self-auto"
          >
            <RefreshCcw className={cn(loading && "animate-spin motion-reduce:animate-none")} aria-hidden="true" />
            Retry
          </Button>
        </div>
      )}

      {/* Explicit Disconnected Prompt when no wallet is linked */}
      {!isWalletLinked ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="py-12">
            <EmptyState
              icon={Wallet}
              title="No wallet connected"
              description="Connect your Freighter or Stellar wallet to view balances, receive payouts, and manage your account."
              action={{
                label: "Connect Wallet",
                onClick: handleConnectFreighter,
              }}
            />
          </CardContent>
        </Card>
      ) : (
        <>

      {/* Wallet Card */}
      <section
        aria-label="Connected wallet"
        className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-card"
      >
        <div className="h-1 bg-primary" aria-hidden="true" />
        <div className="space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Image
                src="/logo.png"
                alt="BettaPay Logo"
                width={32}
                height={32}
                className="size-8 rounded-lg object-contain"
              />
              <span className="font-heading text-lg font-semibold">BettaPay</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={network === "public" ? "info" : "neutral"}>
                Stellar {NETWORK_LABELS[network] ?? network}
              </Badge>
              {isConnected && (
                <Badge variant="success">
                  <CheckCircle2 aria-hidden="true" /> Connected
                </Badge>
              )}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {primaryBalance ? `${primaryBalance.assetCode} Balance` : "Wallet"}
            </p>
            {primaryBalance ? (
              <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
                {formatBalance(primaryBalance.balance)}{" "}
                <span className="text-lg font-normal text-muted-foreground">
                  {primaryBalance.assetCode}
                </span>
              </p>
            ) : loading ? (
              <div role="status" aria-label="Loading balance" className="mt-1">
                <Skeleton className="h-10 w-48" />
              </div>
            ) : (
              <p className="mt-1 text-xl font-semibold">Multi-Asset Non-Custodial Wallet</p>
            )}
          </div>

          <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Wallet Address</p>
              <p className="mt-0.5 font-mono text-sm tabular-nums" title={address || undefined}>
                {shortAddress || "Not connected"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                onClick={() => setQrOpen(true)}
                aria-label="Show QR code"
                className="flex-1 font-semibold sm:flex-none"
              >
                <QrCode aria-hidden="true" /> Receive
              </Button>
              <Button
                onClick={handleCopy}
                variant="outline"
                size="icon"
                aria-label="Copy wallet address"
              >
                {copied ? (
                  <Check className="text-status-ok" aria-hidden="true" />
                ) : (
                  <Copy aria-hidden="true" />
                )}
              </Button>
              <Button
                onClick={handleRefresh}
                variant="outline"
                size="icon"
                aria-label="Refresh balances"
                disabled={loading}
              >
                <RefreshCcw
                  className={cn(loading && "animate-spin motion-reduce:animate-none")}
                  aria-hidden="true"
                />
              </Button>
              <a
                href={getStellarExplorerAccountUrl(address, network)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View on Stellar Expert"
                className={cn(buttonVariants({ variant: "outline", size: "icon" }))}
              >
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Account Picker for multi-account sessions */}
      <AccountPicker />

      {/* Reconnecting Banner */}
      {isReconnecting && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-status-warn-border bg-status-warn-bg px-4 py-2 text-sm text-status-warn"
        >
          <RefreshCcw
            className="size-4 shrink-0 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          <span>Reconnecting... Retrying to fetch balances</span>
        </div>
      )}

      {/* Loading State */}
      {loading && balances.length === 0 && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
      )}


      {/* Empty State */}
      {!loading && !error && balances.length === 0 && address && (
        <Card className="rounded-2xl">
          <CardContent>
            <EmptyState
              icon={Wallet}
              title={isUnfunded ? "Account not funded" : "No assets found"}
              description={isUnfunded
                ? "This Stellar account has not been funded. Fund it with XLM to activate it."
                : "This account has no balances yet. Fund it with XLM or add a trustline to start receiving payments."}
              action={{ label: "Refresh Balances", onClick: handleRefresh }}
            />
          </CardContent>
        </Card>
      )}

      {/* Balances stay visible while refreshing; the store clears them on account/network change. */}
      {balances.length > 0 && (
        <section aria-labelledby="asset-balances-heading" aria-busy={loading} className="space-y-3">
          <h2
            id="asset-balances-heading"
            className="font-heading text-base font-semibold text-foreground"
          >
            Asset balances
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {balances.map((asset) => (
              <li key={`${asset.assetCode}${asset.assetIssuer || ''}`}>
                <Card className="h-full rounded-2xl">
                  <CardContent className="flex h-full flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{asset.assetCode}</p>
                        {asset.assetIssuer && (
                          <p
                            className="mt-0.5 text-xs text-muted-foreground"
                            title={asset.assetIssuer}
                          >
                            Issuer:{" "}
                            <span className="font-mono">
                              {asset.assetIssuer.substring(0, 8)}...{asset.assetIssuer.slice(-6)}
                            </span>
                          </p>
                        )}
                      </div>
                      {asset.assetCode === 'USDC' && <Badge variant="success">Stable</Badge>}
                      {asset.assetCode === 'XLM' && <Badge variant="info">Native</Badge>}
                    </div>
                    <p className="text-2xl font-bold tabular-nums text-foreground [overflow-wrap:anywhere]">
                      {formatBalance(asset.balance)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* QR Code Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Receive payment</DialogTitle>
            <DialogDescription>
              Scan with a Stellar wallet set to {NETWORK_LABELS[network] ?? network}. Only send
              Stellar assets to this address.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            {/* Fixed white in both themes: scanners need dark modules on a light quiet zone. */}
            <div className="rounded-2xl border border-border bg-white p-4">
              <QRCodeSVG
                value={address ? `web+stellar:pay?destination=${address}` : ''}
                size={192}
                level="M"
                title="Stellar address QR code"
              />
            </div>
            <p className="w-full break-all rounded-xl border border-border bg-background p-3 text-center font-mono text-xs text-foreground">
              {address}
            </p>
            <Button className="w-full font-semibold" onClick={handleCopy}>
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : "Copy Address"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Transaction history — reads the active address from the wallet store */}
      <WalletActivityHistory />
        </>
      )}
    </div>
  );
}
