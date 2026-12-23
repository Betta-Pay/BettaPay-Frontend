"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Loader2, CheckCircle2, AlertTriangle, Copy, RefreshCw, Settings } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui';
import { Button } from '@/components/ui';
import {
  getWalletConnectClient,
  isWalletConnectConfigured,
  resetWalletConnectClient,
  WalletConnectConfigError,
} from '@/lib/stellar/walletconnect';
import type {
  StellarWalletConnectNetwork,
  WalletConnectStatus,
  WalletConnectSession,
} from '@/lib/stellar/walletconnect';
import { useAppTranslation } from '@/lib/i18n/useAppTranslation';

function useCopyUri(uri: string) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(uri);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopied(true);
      copyTimerRef.current = setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      // Clipboard API unavailable — silently ignore
    }
  }, [uri]);
  return { copied, copy };
}

type WalletConnectStatusLabelKey =
  | 'walletConnect.status.connecting'
  | 'walletConnect.status.reconnecting'
  | 'walletConnect.status.approving'
  | 'walletConnect.status.connected'
  | 'walletConnect.status.signing'
  | 'walletConnect.status.disconnected'
  | 'walletConnect.status.error';

// `idle` has no label of its own (nothing is shown in that state), so it is
// deliberately omitted here rather than mapped to an empty translation key.
const STATUS_LABEL_KEY: Record<Exclude<WalletConnectStatus, 'idle'>, WalletConnectStatusLabelKey> = {
  connecting: 'walletConnect.status.connecting',
  reconnecting: 'walletConnect.status.reconnecting',
  approving: 'walletConnect.status.approving',
  connected: 'walletConnect.status.connected',
  signing: 'walletConnect.status.signing',
  disconnected: 'walletConnect.status.disconnected',
  error: 'walletConnect.status.error',
};

interface WalletConnectModalProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  network: StellarWalletConnectNetwork;
  onConnected: (session: WalletConnectSession) => void;
}

export function WalletConnectModal({
  open,
  onOpenChange,
  network,
  onConnected,
}: WalletConnectModalProps) {
  const { t } = useAppTranslation();
  const [uri, setUri] = useState<string>('');
  const [status, setStatus] = useState<WalletConnectStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [statusDetail, setStatusDetail] = useState<string>('');
  // Missing NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID (issue #500): retrying cannot
  // help, so this gets its own state instead of the generic "Connection failed".
  const [configError, setConfigError] = useState(false);
  const { copied, copy } = useCopyUri(uri);

  const startedRef = useRef(false);
  const startedNetworkRef = useRef<StellarWalletConnectNetwork | null>(null);
  const closedRef = useRef(false);
  const sessionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSessionTimer = useCallback(() => {
    if (sessionTimerRef.current) {
      clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
  }, []);

  const startConnection = useCallback(async () => {
    const activeNetwork = network;
    startedRef.current = true;
    startedNetworkRef.current = activeNetwork;
    closedRef.current = false;
    clearSessionTimer();
    setUri('');
    setErrorMsg('');
    setStatusDetail('');
    setStatus('idle');
    setConfigError(false);

    if (!isWalletConnectConfigured()) {
      setConfigError(true);
      return;
    }

    resetWalletConnectClient();
    const client = getWalletConnectClient(activeNetwork);

    client.onStatus((s, detail) => {
      if (closedRef.current || startedNetworkRef.current !== activeNetwork) return;
      setStatus(s);
      setStatusDetail(detail ?? '');
      if (s === 'error') setErrorMsg(detail ?? t('walletConnect.errors.unknown'));
    });

    client.onSession((session) => {
      if (closedRef.current || startedNetworkRef.current !== activeNetwork) return;
      if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
      sessionTimerRef.current = setTimeout(() => {
        sessionTimerRef.current = null;
        if (closedRef.current || startedNetworkRef.current !== activeNetwork) return;
        onOpenChange(false);
        onConnected(session);
      }, 800);
    });

    try {
      const wcUri = await client.connect();
      if (closedRef.current || startedNetworkRef.current !== activeNetwork) return;
      setUri(wcUri);
    } catch (err) {
      if (closedRef.current || startedNetworkRef.current !== activeNetwork) return;
      if (err instanceof WalletConnectConfigError) {
        setConfigError(true);
        return;
      }
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : t('walletConnect.errors.startFailed'));
    }
  }, [network, onOpenChange, onConnected, t, clearSessionTimer]);

  useEffect(() => {
    if (!open) {
      closedRef.current = true;
      startedRef.current = false;
      startedNetworkRef.current = null;
      clearSessionTimer();
      return;
    }
    closedRef.current = false;
    if (startedRef.current && startedNetworkRef.current === network) return;
    void startConnection();
  }, [open, network, startConnection, clearSessionTimer]);

  useEffect(
    () => () => {
      if (sessionTimerRef.current) clearTimeout(sessionTimerRef.current);
    },
    [],
  );

  const handleOpenChange = useCallback(
    (v: boolean) => {
      if (!v) {
        closedRef.current = true;
        clearSessionTimer();
        getWalletConnectClient(network).abortInitialization();
        resetWalletConnectClient();
        setUri('');
        setStatus('idle');
        setErrorMsg('');
        setStatusDetail('');
        setConfigError(false);
        startedRef.current = false;
        startedNetworkRef.current = null;
      }
      onOpenChange(v);
    },
    [onOpenChange, network, clearSessionTimer],
  );

  const showQr =
    uri &&
    status !== 'connected' &&
    status !== 'error' &&
    status !== 'reconnecting';
  const showSpinner =
    status === 'approving' ||
    status === 'signing' ||
    status === 'reconnecting' ||
    (status === 'connecting' && !uri);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="bg-card text-card-foreground sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('walletConnect.title')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('walletConnect.description')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-5 py-2" aria-live="polite">
          {configError && (
            <div
              role="alert"
              className="w-full flex items-start gap-2.5 rounded-xl border border-border bg-muted p-4 text-sm text-card-foreground"
            >
              <Settings className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-semibold">{t('walletConnect.notConfigured.title')}</p>
                <p className="text-muted-foreground mt-1">
                  {t('walletConnect.notConfigured.description')}
                </p>
                {process.env.NODE_ENV !== 'production' && (
                  <p className="text-muted-foreground mt-2 text-xs">
                    {t('walletConnect.notConfigured.developerHintPrefix')}{' '}
                    <code className="break-all font-mono text-card-foreground">NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID</code>{' '}
                    {t('walletConnect.notConfigured.developerHintSuffix')}
                  </p>
                )}
              </div>
            </div>
          )}

          {showQr && (
            <div className="flex flex-col items-center gap-3 w-full">
              <p className="text-sm text-muted-foreground text-center">
                {t('walletConnect.scanPrompt')}
              </p>

              {/* Always white: scanners need dark modules on a light quiet zone. */}
              <div
                className="max-w-full rounded-xl border border-border bg-white p-3 shadow-card"
                role="img"
                aria-label={t('walletConnect.qrAriaLabel')}
              >
                <QRCodeSVG
                  value={uri}
                  size={220}
                  level="M"
                  includeMargin={false}
                  className="h-auto max-w-full"
                />
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={copy}
                aria-label={t('walletConnect.copyAriaLabel')}
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="text-status-ok" aria-hidden="true" />
                    {t('walletConnect.copied')}
                  </>
                ) : (
                  <>
                    <Copy aria-hidden="true" />
                    {t('walletConnect.copyUri')}
                  </>
                )}
              </Button>
            </div>
          )}

          {showSpinner && (
            <div className="flex flex-col items-center gap-3 py-6">
              <Loader2
                className="size-8 animate-spin text-primary motion-reduce:animate-none"
                aria-hidden="true"
              />
              <p className="text-sm text-muted-foreground text-center">
                {status === 'reconnecting' && statusDetail
                  ? statusDetail
                  : t(STATUS_LABEL_KEY[status as Exclude<WalletConnectStatus, 'idle'>])}
              </p>
            </div>
          )}

          {status === 'connected' && (
            <div className="flex flex-col items-center gap-3 py-6">
              <CheckCircle2 className="size-10 text-status-ok" aria-hidden="true" />
              <p className="text-sm font-medium text-center">
                {t(STATUS_LABEL_KEY.connected)}
              </p>
            </div>
          )}

          {status === 'error' && (
            <div
              role="alert"
              className="flex w-full flex-col gap-3 rounded-xl border border-status-down-border bg-status-down-bg p-4 text-sm text-status-down"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold">{t('walletConnect.status.error')}</p>
                  {errorMsg && (
                    <p className="mt-1 break-words">{errorMsg}</p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                className="w-full border-status-down-border bg-card text-status-down hover:bg-status-down-bg hover:text-status-down"
                onClick={startConnection}
              >
                <RefreshCw aria-hidden="true" />
                {t('walletConnect.tryAgain')}
              </Button>
            </div>
          )}

          {status === 'connecting' && uri && (
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <span
                className="inline-block size-1.5 animate-pulse rounded-full bg-primary motion-reduce:animate-none"
                aria-hidden="true"
              />
              {t(STATUS_LABEL_KEY.connecting)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
