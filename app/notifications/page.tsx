"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Bell,
  BellDot,
  CheckCheck,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import MerchantLayout from '@/app/(merchant)/layout';
import { NotificationPreferencesPanel } from '@/components/notifications/NotificationCenter';
import { EmptyState, ErrorDisplay, PageHeader } from '@/components/shared';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@/components/ui';
import { useNotify } from '@/lib/hooks/useNotify';
import { ROUTES } from '@/lib/navigation/routes';
import {
  NOTIFICATION_TYPE_LABELS,
  type NotificationItem,
  type NotificationType,
} from '@/lib/notifications';
import { cn } from '@/lib/utils';
import { csrfHeader } from '@/lib/utils/csrf';

type NotificationFilter = 'all' | 'unread' | 'alerts';

const FILTER_TABS: Array<{ id: NotificationFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'alerts', label: 'Alerts' },
];

const ALERT_NOTIFICATION_TYPES = new Set<NotificationType>(['webhook_failure', 'rate_alert']);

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

function isAlertNotification(notification: NotificationItem): boolean {
  return ALERT_NOTIFICATION_TYPES.has(notification.type);
}

export default function NotificationsPage() {
  const notify = useNotify();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const refresh = useCallback(async () => {
    setLoadError(null);
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Unable to load notifications right now.');
      }
      const payload = await response.json();
      setNotifications(payload.notifications ?? []);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load notifications right now.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications]
  );

  const alertsCount = useMemo(
    () => notifications.filter(isAlertNotification).length,
    [notifications]
  );

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((notification) => !notification.read);
    }
    if (filter === 'alerts') {
      return notifications.filter(isAlertNotification);
    }
    return notifications;
  }, [notifications, filter]);

  const tabCounts: Record<NotificationFilter, number> = {
    all: notifications.length,
    unread: unreadCount,
    alerts: alertsCount,
  };

  const handleMarkAllRead = useCallback(async () => {
    const previous = notifications;
    setIsMarkingAll(true);
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));

    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...csrfHeader() },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      if (!response.ok) {
        throw new Error('Failed to mark all notifications as read.');
      }
      await refresh();
    } catch (error) {
      setNotifications(previous);
      notify.error(
        error instanceof Error ? error.message : 'Failed to mark all notifications as read.'
      );
    } finally {
      setIsMarkingAll(false);
    }
  }, [notifications, notify, refresh]);

  const handleMarkRead = useCallback(
    async (id: string) => {
      const target = notifications.find((item) => item.id === id);
      if (!target || target.read) return;

      const previous = notifications;
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item))
      );

      try {
        const response = await fetch('/api/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...csrfHeader() },
          body: JSON.stringify({ action: 'mark_read', id }),
        });
        if (!response.ok) {
          throw new Error('Failed to update notification status.');
        }
        await refresh();
      } catch (error) {
        setNotifications(previous);
        notify.error(
          error instanceof Error ? error.message : 'Failed to update notification status.'
        );
      }
    },
    [notifications, notify, refresh]
  );

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % FILTER_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + FILTER_TABS.length) % FILTER_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = FILTER_TABS.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = FILTER_TABS[nextIndex];
    setFilter(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <MerchantLayout>
      <div className="space-y-6 pb-10">
        <PageHeader
          breadcrumb={
            <Link
              href={ROUTES.DASHBOARD}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Dashboard</span>
            </Link>
          }
          eyebrow="Activity"
          title="Notifications"
          description="Monitor settlements, webhook deliveries, FX rate alerts, and compliance updates."
          actions={
            <>
              <Badge
                variant={unreadCount > 0 ? 'default' : 'neutral'}
                className="h-7 px-3 text-xs font-semibold tabular-nums"
              >
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl"
                disabled={loading || unreadCount === 0 || isMarkingAll}
                loading={isMarkingAll}
                loadingText="Marking..."
                onClick={handleMarkAllRead}
              >
                <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Mark all read
              </Button>
            </>
          }
        />

        <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <Card className="rounded-2xl border-border shadow-card">
            <CardHeader className="border-b pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <div
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-amber-700 dark:text-primary"
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <CardTitle>Inbox</CardTitle>
                    <CardDescription className="text-xs">
                      Select an unread item to mark it as read.
                    </CardDescription>
                  </div>
                </div>

                <div
                  role="tablist"
                  aria-label="Filter notifications"
                  className="inline-flex w-fit items-center gap-1 rounded-xl border border-border bg-muted/50 p-1"
                >
                  {FILTER_TABS.map((tab, index) => {
                    const isSelected = filter === tab.id;
                    const count = tabCounts[tab.id];
                    return (
                      <button
                        key={tab.id}
                        ref={(el) => {
                          tabRefs.current[index] = el;
                        }}
                        id={`notifications-tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        aria-controls="notifications-inbox-panel"
                        tabIndex={isSelected ? 0 : -1}
                        onClick={() => setFilter(tab.id)}
                        onKeyDown={(event) => handleTabKeyDown(event, index)}
                        className={cn(
                          'inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isSelected
                            ? 'bg-card text-foreground shadow-xs font-semibold'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={cn(
                            'inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums',
                            isSelected
                              ? 'bg-primary/15 text-amber-800 dark:text-primary'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </CardHeader>

            <CardContent
              id="notifications-inbox-panel"
              role="tabpanel"
              aria-labelledby={`notifications-tab-${filter}`}
            >
              {loading ? (
                <div role="status" aria-label="Loading notifications" className="space-y-3">
                  <span className="sr-only">Loading notifications...</span>
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-4 rounded-xl border border-border bg-muted/15 p-4"
                    >
                      <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <Skeleton className="h-4 w-44" />
                          <Skeleton className="h-2.5 w-2.5 rounded-full" />
                        </div>
                        <Skeleton className="h-3.5 w-full" />
                        <Skeleton className="h-3 w-40" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : loadError && notifications.length === 0 ? (
                <ErrorDisplay
                  message={loadError}
                  onRetry={() => {
                    setLoading(true);
                    refresh();
                  }}
                />
              ) : filteredNotifications.length === 0 ? (
                filter === 'unread' ? (
                  <EmptyState
                    icon={CheckCheck}
                    title="You're all caught up"
                    description="There are no unread notifications in your inbox."
                    action={{
                      label: 'View all notifications',
                      onClick: () => setFilter('all'),
                    }}
                  />
                ) : filter === 'alerts' ? (
                  <EmptyState
                    icon={ShieldAlert}
                    title="No active alerts"
                    description="No webhook failures or FX rate alerts have been triggered."
                    action={{
                      label: 'View all notifications',
                      onClick: () => setFilter('all'),
                    }}
                  />
                ) : (
                  <EmptyState
                    icon={Bell}
                    title="Your inbox is empty"
                    description="Settlement updates, webhook alerts, and rate movements will appear here."
                  />
                )
              ) : (
                <ul className="space-y-2.5" aria-label="Notification items">
                  {filteredNotifications.map((notification) => {
                    const Icon = TYPE_ICONS[notification.type];

                    return (
                      <li key={notification.id}>
                        <button
                          type="button"
                          onClick={() => handleMarkRead(notification.id)}
                          className={cn(
                            'flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
                            notification.read
                              ? 'border-border bg-muted/20 hover:bg-muted/40'
                              : 'border-primary/25 bg-primary/[0.06] hover:bg-primary/10'
                          )}
                        >
                          <div
                            aria-hidden="true"
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border',
                              notification.read
                                ? 'border-border bg-background text-muted-foreground'
                                : TYPE_ICON_STYLES[notification.type]
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={cn(
                                  'text-sm text-foreground',
                                  notification.read ? 'font-medium' : 'font-semibold'
                                )}
                              >
                                {!notification.read && <span className="sr-only">Unread: </span>}
                                {notification.title}
                              </p>
                              {!notification.read && (
                                <span
                                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary ring-2 ring-primary/25"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                              {notification.body}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground tabular-nums">
                              <span>{NOTIFICATION_TYPE_LABELS[notification.type]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatNotificationTime(notification.createdAt)}</span>
                              {!notification.read && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-amber-700 dark:text-primary">
                                    Click to mark read
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border shadow-card">
            <CardHeader className="border-b pb-4">
              <CardTitle>Event preferences</CardTitle>
              <CardDescription>
                Choose which events generate real-time notifications.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <NotificationPreferencesPanel />
            </CardContent>
          </Card>
        </div>
      </div>
    </MerchantLayout>
  );
}
