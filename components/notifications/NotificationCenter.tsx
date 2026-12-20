"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  BellDot,
  CheckCheck,
  ChevronRight,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Skeleton,
  Toggle,
} from '@/components/ui';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NOTIFICATION_TYPE_LABELS,
  type NotificationItem,
  type NotificationPreferences,
  type NotificationType,
} from '@/lib/notifications';
import { cn } from '@/lib/utils';
import { csrfHeader } from '@/lib/utils/csrf';

interface NotificationCenterProps {
  unreadNotificationCount?: number;
  /** Unread admin alerts; counted in the badge and linked from the menu. */
  alertUnreadCount?: number;
}

const TYPE_ICONS: Record<NotificationType, typeof Bell> = {
  settlement: Wallet,
  webhook_failure: ShieldAlert,
  rate_alert: TrendingUp,
  kyc: BellDot,
};

const TYPE_ICON_STYLES: Record<NotificationType, string> = {
  settlement: 'border-status-ok-border bg-status-ok-bg text-status-ok',
  webhook_failure: 'border-status-down-border bg-status-down-bg text-status-down',
  rate_alert: 'border-status-warn-border bg-status-warn-bg text-status-warn',
  kyc: 'border-status-info-border bg-status-info-bg text-status-info',
};

const PREFERENCE_DESCRIPTIONS: Record<NotificationType, string> = {
  settlement: 'Settlement lifecycle updates',
  webhook_failure: 'Webhook retries and delivery problems',
  rate_alert: 'Rate movement warnings',
  kyc: 'Customer or compliance updates',
};

function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return 'Just now';
  }
  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

async function fetchNotifications(): Promise<{
  notifications: NotificationItem[];
  preferences: NotificationPreferences;
  unreadCount: number;
}> {
  const response = await fetch('/api/notifications', { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('Unable to load notifications');
  }

  return response.json();
}

export function NotificationCenter({
  unreadNotificationCount = 0,
  alertUnreadCount = 0,
}: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const prefIdPrefix = useId();

  // Escape closes the popover and returns focus to the bell trigger (#1155).
  useEffect(() => {
    if (!open) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    };

    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, [open]);

  const refresh = useCallback(async () => {
    try {
      const payload = await fetchNotifications();
      setNotifications(payload.notifications ?? []);
      setPreferences(payload.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES);
      setHasFetched(true);
    } catch {
      // Silently fail; UI will show empty state and keep the bell available.
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    refresh().finally(() => setLoading(false));

    const tick = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };

    const timer = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const eventSource = new EventSource('/api/notifications/stream');
    // The route frames every push as `event: notification`, and named events
    // never reach `onmessage` — listening only there dropped real-time updates
    // silently (#1134).
    const onNotification = () => {
      refresh();
    };
    eventSource.addEventListener('notification', onNotification);

    return () => {
      eventSource.removeEventListener('notification', onNotification);
      eventSource.close();
    };
  }, [refresh]);

  const localUnreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications]
  );

  const unreadCount = useMemo(() => {
    if (hasFetched) {
      return localUnreadCount + alertUnreadCount;
    }
    return Math.max(unreadNotificationCount, localUnreadCount) + alertUnreadCount;
  }, [hasFetched, localUnreadCount, unreadNotificationCount, alertUnreadCount]);

  const handleMarkAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...csrfHeader() },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      await refresh();
    } catch {
      // Keep optimistic update on failure
    }
  }, [refresh]);

  const handleTogglePreference = useCallback(
    async (key: NotificationType) => {
      const previousPreferences = preferences;
      const nextPreferences = { ...preferences, [key]: !preferences[key] };
      setPreferences(nextPreferences);

      try {
        const response = await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...csrfHeader() },
          body: JSON.stringify({ action: 'set_preferences', preferences: nextPreferences }),
        });
        if (!response.ok) {
          throw new Error('Failed to update notification preferences');
        }
        await refresh();
      } catch {
        setPreferences(previousPreferences);
      }
    },
    [preferences, refresh]
  );

  const handleMarkRead = useCallback(
    async (id: string) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
      try {
        await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...csrfHeader() },
          body: JSON.stringify({ action: 'mark_read', id }),
        });
        await refresh();
      } catch {
        // Keep optimistic update on failure
      }
    },
    [refresh]
  );

  const notificationLabel =
    unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications';
  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);
  const preferenceKeys = Object.keys(DEFAULT_NOTIFICATION_PREFERENCES) as NotificationType[];
  const enabledPreferencesCount = preferenceKeys.filter((key) => preferences[key]).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <span ref={triggerRef} className="contents">
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label={notificationLabel}
              aria-expanded={open}
              className="relative min-h-[44px] min-w-[44px] rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {unreadCount > 0 && (
                <span
                  data-testid="notification-unread-badge"
                  aria-hidden="true"
                  className="absolute top-1 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none tabular-nums text-destructive-foreground ring-2 ring-background shadow-xs"
                >
                  {badgeText}
                </span>
              )}
            </Button>
          }
        />
      </span>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[380px] max-w-[calc(100vw-1.5rem)] gap-0 overflow-hidden rounded-2xl border-border p-0 shadow-dropdown"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <PopoverTitle className="text-base font-semibold text-foreground">
              Notifications
            </PopoverTitle>
            <Badge
              variant={unreadCount > 0 ? 'default' : 'neutral'}
              className="h-5 px-2 text-[11px] font-semibold tabular-nums"
            >
              {unreadCount > 0 ? `${unreadCount} unread` : 'All read'}
            </Badge>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={localUnreadCount === 0}
            className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Mark all read
          </Button>
        </div>

        {alertUnreadCount > 0 && (
          <div className="px-3 pt-3">
            <Link
              href="/alerts"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between gap-3 rounded-xl border border-status-down-border bg-status-down-bg px-3 py-2.5 text-status-down transition-colors hover:brightness-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover dark:hover:brightness-110"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-status-down-border bg-background/80">
                  <ShieldAlert className="h-4 w-4 text-status-down" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">
                    {alertUnreadCount} unread platform alert{alertUnreadCount === 1 ? '' : 's'}
                  </span>
                  <span className="block text-[11px] opacity-85">
                    Review active incidents in Alerts
                  </span>
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}

        <div className="max-h-[300px] overflow-y-auto px-3 py-2.5">
          {loading && notifications.length === 0 ? (
            <div role="status" aria-label="Loading notifications" className="space-y-2 py-1">
              <span className="sr-only">Loading notifications...</span>
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/20 p-2.5"
                >
                  <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/5" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2.5 w-2/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div
              role="status"
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-4 py-7 text-center"
            >
              <div
                aria-hidden="true"
                className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground"
              >
                <Bell className="h-[18px] w-[18px]" />
              </div>
              <p className="text-sm font-semibold text-foreground">No notifications yet</p>
              <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-muted-foreground">
                Settlement updates, webhook warnings, and rate alerts will appear here.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5" aria-label="Recent notifications">
              {notifications.slice(0, 6).map((notification) => {
                const Icon = TYPE_ICONS[notification.type];

                return (
                  <li key={notification.id}>
                    <button
                      type="button"
                      onClick={() => handleMarkRead(notification.id)}
                      className={cn(
                        'group flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover',
                        notification.read
                          ? 'border-transparent bg-muted/25 hover:bg-muted/60'
                          : 'border-primary/25 bg-primary/[0.06] hover:bg-primary/10'
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border',
                          notification.read
                            ? 'border-border bg-background text-muted-foreground'
                            : TYPE_ICON_STYLES[notification.type]
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={cn(
                              'truncate text-sm text-foreground',
                              notification.read ? 'font-medium' : 'font-semibold'
                            )}
                          >
                            {!notification.read && <span className="sr-only">Unread: </span>}
                            {notification.title}
                          </p>
                          {!notification.read && (
                            <span
                              data-testid={`unread-dot-${notification.id}`}
                              className="h-2 w-2 shrink-0 rounded-full bg-primary ring-2 ring-primary/25"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {notification.body}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground tabular-nums">
                          <span>{NOTIFICATION_TYPE_LABELS[notification.type]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatNotificationTime(notification.createdAt)}</span>
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-border bg-muted/20 px-4 py-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">
              Inline preferences
            </p>
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
              {enabledPreferencesCount}/{preferenceKeys.length} active
            </span>
          </div>

          <div className="space-y-1.5">
            {preferenceKeys.map((key) => {
              const toggleId = `${prefIdPrefix}-pref-${key}`;
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-card/80 px-2.5 py-1.5 transition-colors hover:bg-card"
                >
                  <label
                    htmlFor={toggleId}
                    className="flex-1 cursor-pointer select-none text-xs font-medium text-foreground"
                  >
                    {NOTIFICATION_TYPE_LABELS[key]}
                  </label>
                  <Toggle
                    id={toggleId}
                    size="sm"
                    checked={preferences[key]}
                    label={NOTIFICATION_TYPE_LABELS[key]}
                    aria-label={`Toggle ${NOTIFICATION_TYPE_LABELS[key]} notifications`}
                    onClick={() => handleTogglePreference(key)}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border bg-card px-3 py-2">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="flex min-h-[36px] w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-amber-700 transition-colors hover:bg-muted/70 hover:text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-primary dark:hover:text-primary"
          >
            <span>View all notifications</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function NotificationPreferencesPanel() {
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const panelIdPrefix = useId();

  const refresh = useCallback(async () => {
    try {
      const payload = await fetchNotifications();
      setPreferences(payload.preferences ?? DEFAULT_NOTIFICATION_PREFERENCES);
    } catch {
      // keep defaults when the request fails
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleTogglePreference = useCallback(
    async (key: NotificationType) => {
      const previousPreferences = preferences;
      const nextPreferences = { ...preferences, [key]: !preferences[key] };
      setPreferences(nextPreferences);

      try {
        const response = await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...csrfHeader() },
          body: JSON.stringify({ action: 'set_preferences', preferences: nextPreferences }),
        });
        if (!response.ok) {
          throw new Error('Failed to update notification preferences');
        }
      } catch {
        setPreferences(previousPreferences);
      }
    },
    [preferences]
  );

  return (
    <div className="space-y-3">
      {(Object.keys(DEFAULT_NOTIFICATION_PREFERENCES) as NotificationType[]).map((key) => {
        const toggleId = `${panelIdPrefix}-panel-${key}`;
        return (
          <div
            key={key}
            className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-3 transition-colors hover:bg-muted/30"
          >
            <label htmlFor={toggleId} className="min-w-0 flex-1 cursor-pointer select-none">
              <p className="text-sm font-medium text-foreground">
                {NOTIFICATION_TYPE_LABELS[key]}
              </p>
              <p className="text-xs text-muted-foreground">{PREFERENCE_DESCRIPTIONS[key]}</p>
            </label>
            <Toggle
              id={toggleId}
              checked={preferences[key]}
              label={NOTIFICATION_TYPE_LABELS[key]}
              aria-label={`Toggle ${NOTIFICATION_TYPE_LABELS[key]} notifications`}
              onClick={() => handleTogglePreference(key)}
            />
          </div>
        );
      })}
    </div>
  );
}
