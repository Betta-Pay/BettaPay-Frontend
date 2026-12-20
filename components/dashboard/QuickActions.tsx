"use client";

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui';
import { Plus, BarChart3, Wallet, RefreshCcw, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const actions = [
  { label: 'Create Payment Link', description: 'Share a checkout link', icon: Plus, href: '/payments', tone: 'primary' },
  { label: 'View Transactions', description: 'Inspect payment history', icon: BarChart3, href: '/transactions', tone: 'info' },
  { label: 'Settle Funds', description: 'Convert USDC to NGN', icon: Wallet, href: '/settlement', tone: 'ok' },
  { label: 'Check FX Rate', description: 'Live USDC/NGN rate', icon: RefreshCcw, href: '/fx', tone: 'progress' },
] as const;

const toneClasses: Record<(typeof actions)[number]['tone'], { card: string; iconTile: string; icon: string }> = {
  primary: {
    card: 'border-border bg-card hover:border-primary/40 hover:bg-primary/5',
    iconTile: 'bg-primary/15 border-primary/25',
    icon: 'text-primary',
  },
  info: {
    card: 'border-border bg-card hover:border-status-info-border hover:bg-status-info-bg/50',
    iconTile: 'bg-status-info-bg border-status-info-border',
    icon: 'text-status-info',
  },
  ok: {
    card: 'border-border bg-card hover:border-status-ok-border hover:bg-status-ok-bg/50',
    iconTile: 'bg-status-ok-bg border-status-ok-border',
    icon: 'text-status-ok',
  },
  progress: {
    card: 'border-border bg-card hover:border-status-progress-border hover:bg-status-progress-bg/50',
    iconTile: 'bg-status-progress-bg border-status-progress-border',
    icon: 'text-status-progress',
  },
};

export interface QuickActionsProps {
  className?: string;
}

export function QuickActions({ className }: QuickActionsProps = {}) {
  return (
    <Card className={cn('lg:col-span-3 border border-border bg-card shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold text-foreground">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 grid grid-cols-2 gap-3">
        {actions.map(({ label, description, icon: Icon, href, tone }) => {
          const tc = toneClasses[tone];
          return (
            <Link key={href} href={href} className="group focus-visible:outline-none">
              <div
                className={cn(
                  'flex flex-col gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-150 hover:shadow-sm group-focus-visible:ring-2 group-focus-visible:ring-ring',
                  tc.card
                )}
              >
                <div className="flex items-center justify-between">
                  <div className={cn('w-9 h-9 rounded-lg border flex items-center justify-center shrink-0', tc.iconTile)}>
                    <Icon className={cn('w-4 h-4', tc.icon)} aria-hidden="true" />
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground leading-tight">{label}</p>
                  <p className="text-[11px] text-muted-foreground leading-snug">{description}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}
