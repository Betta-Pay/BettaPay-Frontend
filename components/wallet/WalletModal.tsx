"use client";

import { useEffect, type ReactNode } from "react";
import { AlertTriangle, QrCode, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { useWalletStore, type WalletState } from "@/lib/store/walletStore";
import { WalletConnectModal } from "./WalletConnectModal";
import { WalletModalErrorBoundary } from "./WalletModalErrorBoundary";
import { WalletModalShell } from "./WalletModalShell";
import {
  isWalletConnectConfigured,
  normalizeWalletNetwork,
  type WalletConnectSession,
} from "@/lib/stellar/walletconnect";

export interface WalletModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  onConnectWallet?: () => void;
  onConnected?: (address: string) => void | Promise<void>;
}

type WalletConnectError = NonNullable<WalletState["connectError"]>;

const ALERT_TONES = {
  warn: {
    panel: "border-status-warn-border bg-status-warn-bg text-status-warn",
    solid:
      "bg-status-warn text-status-warn-bg hover:bg-status-warn-bg hover:text-status-warn",
    outline:
      "border-status-warn-border bg-card text-status-warn hover:bg-status-warn-bg",
  },
  down: {
    panel: "border-status-down-border bg-status-down-bg text-status-down",
    solid:
      "bg-status-down text-status-down-bg hover:bg-status-down-bg hover:text-status-down",
    outline:
      "border-status-down-border bg-card text-status-down hover:bg-status-down-bg",
  },
} as const;

const ALERT_ACTION_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-current px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";

const PROVIDER_CLASS =
  "flex min-h-14 w-full items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 text-left text-sm font-medium text-card-foreground transition-colors hover:border-input hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-50";

const PROVIDER_CHIP_CLASS =
  "shrink-0 rounded-md border border-border bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground";

function describeConnectError(error: WalletConnectError): {
  tone: keyof typeof ALERT_TONES;
  title: string;
  body: ReactNode;
} {
  switch (error.type) {
    case "not_installed":
      return {
        tone: "warn",
        title: "Freighter Not Installed",
        body: "The Freighter browser extension was not detected. Please install Freighter or ensure it is enabled in your browser extensions.",
      };
    case "cancelled":
      return {
        tone: "down",
        title: "Freighter Access Denied or Cancelled",
        body: "The connection request was declined or permission was missing in Freighter. If you just enabled access in your extension popup, click retry to connect without reloading.",
      };
    case "network_mismatch":
      return {
        tone: "warn",
        title: "Network Mismatch",
        body: (
          <>
            App expects{" "}
            <strong className="font-semibold">{error.expectedNetwork || "Testnet"}</strong>, but
            Freighter is set to{" "}
            <strong className="font-semibold">{error.freighterNetwork || "Mainnet"}</strong>. Please
            switch network in your Freighter extension popup and retry.
          </>
        ),
      };
    default:
      return {
        tone: "down",
        title: "Freighter Connection Error",
        body: error.message || "An unexpected error occurred while connecting to Freighter.",
      };
  }
}

function ConnectErrorAlert({
  error,
  onRetry,
}: {
  error: WalletConnectError;
  onRetry: () => void;
}) {
  const { tone, title, body } = describeConnectError(error);
  const styles = ALERT_TONES[tone];
  const needsInstall = error.type === "not_installed";

  return (
    <div
      role="alert"
      className={cn("space-y-2 rounded-xl border p-3.5 text-xs leading-relaxed", styles.panel)}
    >
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
        {title}
      </p>
      <p className="break-words">{body}</p>
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {needsInstall && (
          <a
            href="https://www.freighter.app/"
            target="_blank"
            rel="noopener noreferrer"
            className={cn(ALERT_ACTION_CLASS, styles.solid)}
          >
            Get Freighter
          </a>
        )}
        <button
          type="button"
          onClick={onRetry}
          className={cn(ALERT_ACTION_CLASS, needsInstall ? styles.outline : styles.solid)}
        >
          Freighter updated — retry
        </button>
      </div>
    </div>
  );
}

function WalletConnectOptions() {
  const connect = useWalletStore((s) => s.connect);
  const connectError = useWalletStore((s) => s.connectError);
  const clearConnectError = useWalletStore((s) => s.clearConnectError);
  const walletConnectConfigured = isWalletConnectConfigured();

  const handleFreighterClick = async () => {
    clearConnectError();
    try {
      await connect("freighter");
    } catch (e) {
      console.error("Freighter connection failed", e);
    }
  };

  const handleWalletConnectClick = async () => {
    if (!isWalletConnectConfigured()) return;
    clearConnectError();
    try {
      await connect("walletconnect");
    } catch (e) {
      console.error("WalletConnect failed", e);
    }
  };

  return (
    <div className="space-y-3">
      {connectError && <ConnectErrorAlert error={connectError} onRetry={handleFreighterClick} />}
      <button type="button" onClick={handleFreighterClick} className={PROVIDER_CLASS}>
        <Wallet className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="min-w-0 flex-1">Freighter Wallet</span>
        <span className={PROVIDER_CHIP_CLASS}>Stellar</span>
      </button>

      <span
        className="block"
        title={
          walletConnectConfigured
            ? undefined
            : "Set NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID to enable WalletConnect."
        }
      >
        <button
          type="button"
          onClick={handleWalletConnectClick}
          disabled={!walletConnectConfigured}
          aria-describedby={
            walletConnectConfigured ? undefined : "walletconnect-configuration-notice"
          }
          className={PROVIDER_CLASS}
        >
          <QrCode className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1">WalletConnect</span>
          <span className={PROVIDER_CHIP_CLASS}>Universal</span>
        </button>
      </span>
      {!walletConnectConfigured && (
        <p
          id="walletconnect-configuration-notice"
          role="status"
          className="break-words text-xs leading-relaxed text-status-warn"
        >
          WalletConnect is unavailable. Set NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID to enable it.
        </p>
      )}
    </div>
  );
}

export function WalletModal({ isOpen = true, onClose, onConnected }: WalletModalProps) {
  const walletModalOpen = useWalletStore((s) => s.walletModalOpen);
  const walletConnectPending = useWalletStore((s) => s.walletConnectPending);
  const walletConnectConfigured = isWalletConnectConfigured();
  const network = useWalletStore((s) => s.network);
  const setWalletModalOpen = useWalletStore((s) => s.setWalletModalOpen);
  const cancelWalletConnect = useWalletStore((s) => s.cancelWalletConnect);
  const resolveWalletConnect = useWalletStore((s) => s.resolveWalletConnect);
  const address = useWalletStore((s) => s.address);

  useEffect(() => {
    if (isOpen !== walletModalOpen) {
      setWalletModalOpen(isOpen);
    }
  }, [isOpen, walletModalOpen, setWalletModalOpen]);

  useEffect(() => {
    if (address && isOpen && onConnected) {
      onConnected(address);
    }
  }, [address, isOpen, onConnected]);

  const handleClose = () => {
    setWalletModalOpen(false);
    onClose?.();
  };

  const handleWalletConnectSession = (session: WalletConnectSession) => {
    resolveWalletConnect(session);
  };

  const handleWalletConnectOpenChange = (open: boolean) => {
    if (!open) {
      cancelWalletConnect();
    }
  };

  return (
    <WalletModalShell
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) handleClose();
      }}
      description="Select a secure provider endpoint to synchronize your ledger state."
    >
      <WalletModalErrorBoundary>
        <WalletConnectOptions />
      </WalletModalErrorBoundary>

      {/* Nested inside the shell so Escape and focus return to this dialog, not
          the page. Keep its chain aligned with the selected Stellar network. */}
      <WalletConnectModal
        open={walletConnectConfigured && walletModalOpen && walletConnectPending}
        onOpenChange={handleWalletConnectOpenChange}
        network={normalizeWalletNetwork(network)}
        onConnected={handleWalletConnectSession}
      />
    </WalletModalShell>
  );
}
