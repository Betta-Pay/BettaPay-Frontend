'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge, Button, Input } from '@/components/ui';
import { announce } from '@/lib/utils/announce';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  RefreshCcw,
  ShieldAlert,
} from 'lucide-react';

interface SessionTimeoutModalProps {
  open: boolean;
  secondsRemaining: number;
  /** Total grace window in seconds used to scale the countdown ring (default: 300s). */
  totalSeconds?: number;
  isExtending?: boolean;
  onExtend: () => void;
  onLogout: () => void;
}

const DEFAULT_GRACE_SECONDS = 300;
const RING_RADIUS = 50;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatCountdown(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safeSeconds / 60);
  const s = safeSeconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/**
 * Warns the user before session expiration with a live SVG countdown ring,
 * crisp final-minute urgency styling, accessible alertdialog semantics,
 * and an optional password re-authentication prompt.
 */
export function SessionTimeoutModal({
  open,
  secondsRemaining,
  totalSeconds = DEFAULT_GRACE_SECONDS,
  isExtending = false,
  onExtend,
  onLogout,
}: SessionTimeoutModalProps) {
  const [reauthPassword, setReauthPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const reauthFormId = useId();
  const extendButtonRef = useRef<HTMLButtonElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const clampedRemaining = Math.max(0, secondsRemaining);
  const isFinalMinute = clampedRemaining <= 60 && clampedRemaining > 0;
  const effectiveTotal = Math.max(totalSeconds, clampedRemaining, 1);
  const progressRatio = Math.min(1, Math.max(0, clampedRemaining / effectiveTotal));
  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const formattedTime = formatCountdown(clampedRemaining);

  useEffect(() => {
    if (!open) {
      setReauthPassword('');
      setShowPassword(false);
      return;
    }

    if (isFinalMinute) {
      announce(
        `Final minute of session. Re-authenticate now to prevent logout. ${clampedRemaining} seconds left.`
      );
    } else {
      announce(
        `Session expiring in ${clampedRemaining} seconds. Stay logged in to continue.`
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isFinalMinute]);

  // Move focus cleanly to the primary interaction target when opening or entering
  // the urgent final-minute re-authentication state.
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      if (isFinalMinute && passwordInputRef.current) {
        passwordInputRef.current.focus();
      } else {
        extendButtonRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, isFinalMinute]);

  const handleReauthSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isExtending) return;
    onExtend();
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        role="alertdialog"
        aria-modal="true"
        showCloseButton={false}
        className={cn(
          'sm:max-w-md overflow-hidden transition-colors duration-200',
          isFinalMinute && 'border-status-down-border'
        )}
      >
        <div
          aria-hidden="true"
          className={cn(
            '-mx-[var(--dialog-padding)] -mt-[var(--dialog-padding)] h-1.5 w-[calc(100%+var(--dialog-padding)*2)] transition-colors duration-200',
            isFinalMinute ? 'bg-destructive' : 'bg-warning'
          )}
        />

        <DialogHeader className="pe-0 pt-1">
          <div className="flex items-start gap-3.5">
            <div
              aria-hidden="true"
              className={cn(
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors',
                isFinalMinute
                  ? 'border-status-down-border bg-status-down-bg text-status-down'
                  : 'border-status-warn-border bg-status-warn-bg text-status-warn'
              )}
            >
              {isFinalMinute ? (
                <ShieldAlert className="h-5 w-5 animate-pulse motion-reduce:animate-none" />
              ) : (
                <AlertTriangle className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="text-base sm:text-lg">
                  {isFinalMinute ? 'Re-authenticate Session' : 'Session Expiring'}
                </DialogTitle>
                <Badge
                  variant={isFinalMinute ? 'destructive' : 'warning'}
                  className="text-[11px] font-semibold"
                >
                  {isFinalMinute ? 'Final minute' : 'Inactivity notice'}
                </Badge>
              </div>
              <DialogDescription>
                {isFinalMinute
                  ? 'Final minute grace window: confirm activity now to prevent automatic logout.'
                  : 'Your session will expire soon due to inactivity.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          className={cn(
            'flex flex-col items-center rounded-xl border px-4 py-4 transition-colors',
            isFinalMinute
              ? 'border-status-down-border bg-status-down-bg/40'
              : 'border-border bg-muted/30'
          )}
        >
          <div
            role="timer"
            aria-label={`${formattedTime} remaining before automatic logout`}
            className="relative flex h-28 w-28 items-center justify-center"
          >
            <svg
              viewBox="0 0 120 120"
              className="h-full w-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="7"
                className="stroke-muted-foreground/20"
              />
              <circle
                cx="60"
                cy="60"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                className={cn(
                  'transition-[stroke-dashoffset,stroke] duration-500 ease-linear motion-reduce:transition-none',
                  isFinalMinute ? 'stroke-destructive' : 'stroke-warning'
                )}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span
                className={cn(
                  'text-2xl font-bold tracking-tight tabular-nums',
                  isFinalMinute ? 'text-status-down' : 'text-foreground'
                )}
              >
                {formattedTime}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Remaining
              </span>
            </div>
          </div>

          <p
            className={cn(
              'mt-2.5 text-center text-xs font-medium',
              isFinalMinute ? 'text-status-down' : 'text-muted-foreground'
            )}
          >
            {isFinalMinute
              ? 'Urgent: your session is about to expire'
              : 'Time remaining before automatic logout'}
          </p>
        </div>

        {isFinalMinute && (
          <form
            id={reauthFormId}
            onSubmit={handleReauthSubmit}
            className="space-y-2 rounded-xl border border-border bg-card p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="reauth-password"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <KeyRound className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                Quick Re-auth (Optional)
              </label>
              <span className="text-[11px] text-muted-foreground">Press Enter to continue</span>
            </div>
            <div className="relative">
              <Input
                ref={passwordInputRef}
                id="reauth-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password to verify..."
                value={reauthPassword}
                onChange={(e) => setReauthPassword(e.target.value)}
                autoComplete="current-password"
                disabled={isExtending}
                className="h-10 rounded-xl border-input bg-background pr-10 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </form>
        )}

        <DialogFooter className="mt-1 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={onLogout}
            disabled={isExtending}
            className="w-full sm:w-auto rounded-xl border-border text-muted-foreground hover:border-status-down-border hover:bg-status-down-bg hover:text-status-down"
          >
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Logout
          </Button>
          <Button
            ref={extendButtonRef}
            type={isFinalMinute ? 'submit' : 'button'}
            form={isFinalMinute ? reauthFormId : undefined}
            onClick={isFinalMinute ? undefined : onExtend}
            disabled={isExtending}
            loading={isExtending}
            loadingText="Extending..."
            className="w-full sm:w-auto rounded-xl font-semibold"
          >
            <RefreshCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            {isFinalMinute ? 'Re-authenticate & Stay Logged In' : 'Extend Session'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

