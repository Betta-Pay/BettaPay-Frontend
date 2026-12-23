"use client";

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, DollarSign, Users, Zap, SlidersHorizontal } from 'lucide-react';
import { usePlatformTicker } from '@/lib/hooks/usePlatformTicker';
import { CurrencyDisplay } from '@/components/shared';
import { Card, CardContent } from '@/components/ui';
import { buttonVariants } from '@/components/ui/button';
import { STATUS_TONE_BADGE, STATUS_TONE_DOT, STATUS_TONE_TEXT } from '@/lib/status/palette';
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface PlatformTickerProps {
  defaultPollIntervalMs?: number;
  className?: string;
}

export function PlatformTicker({ defaultPollIntervalMs = 3000, className }: PlatformTickerProps) {
  const [pollRate, setPollRate] = useState<number>(defaultPollIntervalMs);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('bettapay:admin:ticker_rate');
      if (stored) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed > 0) {
          setPollRate(parsed);
        }
      }
    }
  }, []);

  const { ticker, isFetching } = usePlatformTicker(pollRate);

  const animationVariant = shouldReduceMotion
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: -6 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25, ease: 'easeOut' } };

  return (
    <Card className={cn('py-0', className)}>
      <CardContent className="p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-semibold">
          {/* Live Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="relative flex h-2.5 w-2.5">
              <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 motion-reduce:animate-none', STATUS_TONE_DOT.ok)} />
              <span className={cn('relative inline-flex h-2.5 w-2.5 rounded-full', STATUS_TONE_DOT.ok)} />
            </span>
            <span className={cn('text-[11px] font-bold uppercase tracking-wider', STATUS_TONE_TEXT.ok)}>
              LIVE TICKER
            </span>
            <span className="text-muted-foreground font-mono text-[10px]">
              ({pollRate / 1000}s poll)
            </span>
            {isFetching && (
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse motion-reduce:animate-none" title="Updating..." />
            )}
          </div>

          {/* Real-time Ticker Metrics */}
          <div className="flex flex-wrap items-center gap-6 sm:gap-8 min-w-0">
            {/* Live Volume */}
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('shrink-0 rounded-lg border p-1.5', STATUS_TONE_BADGE.progress)}>
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Real-Time Volume</p>
                <motion.div key={ticker.liveVolume} {...animationVariant} className="font-bold text-foreground text-sm">
                  <CurrencyDisplay amount={ticker.liveVolume} currency="USDC" />
                </motion.div>
              </div>
            </div>

            {/* Live Fees */}
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('shrink-0 rounded-lg border p-1.5', STATUS_TONE_BADGE.ok)}>
                <DollarSign className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Live Fees Generated</p>
                <motion.div key={ticker.liveFees} {...animationVariant} className="font-bold text-foreground text-sm">
                  <CurrencyDisplay amount={ticker.liveFees} currency="USDC" />
                </motion.div>
              </div>
            </div>

            {/* Active Merchants */}
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('shrink-0 rounded-lg border p-1.5', STATUS_TONE_BADGE.info)}>
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Active Merchants</p>
                <motion.div key={ticker.activeMerchants} {...animationVariant} className="font-bold text-foreground text-sm">
                  {ticker.activeMerchants.toLocaleString()}
                </motion.div>
              </div>
            </div>

            {/* TPS / Throughput */}
            <div className="flex items-center gap-2 min-w-0">
              <div className={cn('shrink-0 rounded-lg border p-1.5', STATUS_TONE_BADGE.warn)}>
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Throughput</p>
                <motion.div key={ticker.tps} {...animationVariant} className="font-bold text-foreground text-sm font-mono">
                  {ticker.tps} tx/s
                </motion.div>
              </div>
            </div>
          </div>

          {/* Admin Settings Link */}
          <Link
            href="/admin/settings"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'ml-auto')}
          >
            <SlidersHorizontal aria-hidden="true" />
            Rate Controls
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
