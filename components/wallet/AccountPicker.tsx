"use client";

import { memo, useCallback, useMemo, useState, type KeyboardEvent } from 'react';

import { useWalletStore } from '@/lib/store/walletStore';
import {
  isValidStellarAddress,
  shortenStellarAddress,
  toDisplaySafeStellarAddress,
} from '@/lib/stellar/utils';
import { Check, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AccountPickerProps {
  onAccountSelected?: (address: string) => void;
  className?: string;
}

interface AccountItemProps {
  acc: string;
  index: number;
  isSelected: boolean;
  /** Only one option sits in the tab order; arrow keys reach the rest. */
  isTabStop: boolean;
  onSelect: (acc: string) => void;
  onFocus: (acc: string) => void;
}

const AccountItem = memo(function AccountItem({
  acc,
  index,
  isSelected,
  isTabStop,
  onSelect,
  onFocus,
}: AccountItemProps) {
  // Never render the raw value — only its base32-filtered form.
  const safeAcc = toDisplaySafeStellarAddress(acc);
  const shortAcc = shortenStellarAddress(acc);
  return (
    <button
      type="button"
      role="option"
      tabIndex={isTabStop ? 0 : -1}
      onClick={() => onSelect(acc)}
      onFocus={() => onFocus(acc)}
      className={cn(
        'flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left font-mono text-xs transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
        isSelected
          ? 'border-primary bg-primary/10 font-semibold text-foreground'
          : 'border-border bg-card text-muted-foreground hover:border-input hover:bg-muted hover:text-foreground',
      )}
      aria-label={`Select account ${safeAcc}`}
      aria-selected={isSelected}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-sans text-xs tabular-nums text-secondary-foreground">
          #{index + 1}
        </span>
        <span className="truncate">{shortAcc}</span>
      </div>
      {isSelected && <Check className="size-4 shrink-0" aria-hidden="true" />}
    </button>
  );
});

export function AccountPicker({ onAccountSelected, className = '' }: AccountPickerProps) {
  const address = useWalletStore((s) => s.address);
  const stellarAccounts = useWalletStore((s) => s.stellarAccounts);
  const selectAccount = useWalletStore((s) => s.selectAccount);
  const [focusedAccount, setFocusedAccount] = useState<string | null>(null);

  const handleSelect = useCallback((account: string) => {
    selectAccount(account);
    if (onAccountSelected) {
      onAccountSelected(account);
    }
  }, [selectAccount, onAccountSelected]);

  // Defense in depth: only offer well-formed G... public keys, whatever the
  // wallet session handed us.
  const accounts = useMemo(
    () => (stellarAccounts ?? []).filter(isValidStellarAddress),
    [stellarAccounts],
  );

  if (accounts.length <= 1) {
    return null;
  }

  const tabStop =
    [focusedAccount, address].find((acc) => acc && accounts.includes(acc)) ?? accounts[0];

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = accounts.indexOf(tabStop);
    const last = accounts.length - 1;
    const targets: Record<string, number> = {
      ArrowDown: Math.min(current + 1, last),
      ArrowUp: Math.max(current - 1, 0),
      Home: 0,
      End: last,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.currentTarget.querySelectorAll<HTMLElement>('[role="option"]')[target]?.focus();
  };

  return (
    <div className={cn('space-y-3 rounded-2xl border border-border bg-card p-4 text-card-foreground', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="size-4 text-muted-foreground" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-foreground">Select Active Account</h3>
        </div>
        <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-xs font-medium tabular-nums text-secondary-foreground">
          {accounts.length} Accounts Presented
        </span>
      </div>

      <p className="text-xs text-muted-foreground">
        This session presented multiple Stellar accounts. Choose which account to inspect and transact with.
      </p>

      <div
        className="space-y-2"
        role="listbox"
        aria-label="Available accounts"
        onKeyDown={handleKeyDown}
      >
        {accounts.map((acc, index) => (
          <AccountItem
            key={acc}
            acc={acc}
            index={index}
            isSelected={acc === address}
            isTabStop={acc === tabStop}
            onSelect={handleSelect}
            onFocus={setFocusedAccount}
          />
        ))}
      </div>
    </div>
  );
}
