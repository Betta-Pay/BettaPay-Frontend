"use client";

import { useEffect, useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { truncateAddress } from '@/lib/utils/format';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface CopyAddressProps {
  address: string;
  showIconOnly?: boolean;
  className?: string;
  truncate?: boolean;
}

const COPY_FEEDBACK_DURATION_MS = 2000;

export const CopyAddress = ({
  address,
  showIconOnly = false,
  className,
  truncate = true,
}: CopyAddressProps) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      let copiedSuccessfully = false;

      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(address);
          copiedSuccessfully = true;
        } catch {
          copiedSuccessfully = false;
        }
      }

      if (!copiedSuccessfully) {
        const textArea = document.createElement('textarea');
        textArea.value = address;
        textArea.setAttribute('readonly', '');
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        copiedSuccessfully = document.execCommand('copy');
        document.body.removeChild(textArea);
      }

      if (!copiedSuccessfully) {
        throw new Error('Clipboard copy was not confirmed');
      }

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }

      setCopied(true);
      toast.success('Address copied to clipboard');
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, COPY_FEEDBACK_DURATION_MS);
    } catch (err) {
      console.error(err);
      toast.error('Failed to copy address');
    }
  };

  const displayAddress = truncate ? truncateAddress(address) : address;

  if (showIconOnly) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn(
                'relative min-h-[44px] min-w-[44px] shrink-0 text-muted-foreground hover:text-foreground',
                copied && 'text-status-ok hover:text-status-ok',
                className
              )}
              onClick={handleCopy}
              aria-label={`Wallet address: ${address}`}
            >
              {copied ? (
                <Check className="h-4 w-4 text-status-ok" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="sr-only" role="status" aria-live="polite">
                {copied ? 'Copied to clipboard' : ''}
              </span>
            </Button>
          </TooltipTrigger>
          <TooltipContent className="font-mono break-all">
            {address}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger>
          <div
            data-slot="copy-address"
            data-copied={copied ? 'true' : 'false'}
            className={cn(
              'relative inline-flex max-w-full min-w-0 items-center gap-2 rounded-lg border border-border bg-secondary/70 px-2.5 py-1.5 text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer select-none touch-manipulation',
              copied && 'border-status-ok-border bg-status-ok-bg',
              className
            )}
            onClick={handleCopy}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCopy(e as unknown as React.MouseEvent);
              }
            }}
            aria-label={`Wallet address: ${address}`}
          >
            <span
              className={cn(
                'font-mono text-xs sm:text-sm tabular-nums',
                truncate ? 'whitespace-nowrap' : 'truncate',
                copied && 'opacity-0'
              )}
            >
              {displayAddress}
            </span>
            {copied ? (
              <span className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Copy
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            {copied && (
              <span
                data-slot="copy-address-badge"
                className="pointer-events-none absolute inset-0 inline-flex items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold text-status-ok whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Copied</span>
              </span>
            )}
            <span className="sr-only" role="status" aria-live="polite">
              {copied ? 'Copied to clipboard' : ''}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent className="font-mono break-all">
          {address}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
