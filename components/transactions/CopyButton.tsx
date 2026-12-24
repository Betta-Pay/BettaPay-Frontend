"use client";

import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotify } from '@/lib/hooks/useNotify';
import { useWalletStore } from '@/lib/store/walletStore';

const FEEDBACK_MS = 2000;

/** Icon-only copy control shared by ids, hashes, addresses and payloads. */
export const CopyButton = ({ value, label }: { value: string; label: string }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const { success, error } = useNotify();
  const isSigning = useWalletStore((s) => s.isSigning);
  const walletConnectPending = useWalletStore((s) => s.walletConnectPending);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      success(`${label} copied to clipboard`);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), FEEDBACK_MS);
    } catch (err) {
      console.error(err);
      error(`Failed to copy ${label.toLowerCase()}`);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      onClick={handleCopy}
      disabled={isSigning || walletConnectPending}
      aria-label={`Copy ${label.toLowerCase()}`}
      title={`Copy ${label.toLowerCase()}`}
      className="text-muted-foreground hover:text-foreground"
    >
      {copied ? (
        <Check className="text-status-ok" aria-hidden="true" />
      ) : (
        <Copy aria-hidden="true" />
      )}
    </Button>
  );
};
