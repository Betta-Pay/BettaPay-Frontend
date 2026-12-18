import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import NotificationsPage from '../page';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationItem } from '@/lib/notifications';

jest.mock('@/app/(merchant)/layout', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="merchant-shell">{children}</div>
  ),
}));

jest.mock('@/components/notifications/NotificationCenter', () => ({
  NotificationPreferencesPanel: () => <div data-testid="preferences-panel" />,
}));

jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: () => ({
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  }),
}));

function makeNotification(overrides: Partial<NotificationItem> = {}): NotificationItem {
  return {
    id: 'n-1',
    type: 'settlement',
    title: 'Settlement processed',
    body: 'NGN 275,000 settled.',
    read: false,
    createdAt: new Date('2026-11-01T10:00:00.000Z').toISOString(),
    source: 'settlement-engine',
    dedupeKey: 'settlement:n-1',
    ...overrides,
  };
}

describe('NotificationsPage', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('wraps the page in the merchant shell with back navigation and loading skeleton', async () => {
    let resolveFetch: (value: unknown) => void = () => {};
    global.fetch = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    ) as unknown as typeof fetch;

    render(<NotificationsPage />);

    expect(screen.getByTestId('merchant-shell')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to dashboard/i })).toHaveAttribute(
      'href',
      '/dashboard'
    );
    expect(screen.getByRole('status', { name: /loading notifications/i })).toBeInTheDocument();

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => ({
          notifications: [],
          preferences: DEFAULT_NOTIFICATION_PREFERENCES,
          unreadCount: 0,
        }),
      });
    });

    expect(await screen.findByText('Your inbox is empty')).toBeInTheDocument();
  });

  it('filters between All, Unread, and Alerts tabs and supports arrow-key navigation', async () => {
    const items: NotificationItem[] = [
      makeNotification({ id: 'n-1', type: 'settlement', title: 'Settlement processed', read: true }),
      makeNotification({ id: 'n-2', type: 'webhook_failure', title: 'Webhook delivery failed', read: false }),
      makeNotification({ id: 'n-3', type: 'rate_alert', title: 'FX rate alert', read: true }),
    ];

    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        notifications: items,
        preferences: DEFAULT_NOTIFICATION_PREFERENCES,
        unreadCount: 1,
      }),
    })) as unknown as typeof fetch;

    render(<NotificationsPage />);

    expect(await screen.findByText('Settlement processed')).toBeInTheDocument();
    expect(screen.getByText('Webhook delivery failed')).toBeInTheDocument();
    expect(screen.getByText('FX rate alert')).toBeInTheDocument();

    const allTab = screen.getByRole('tab', { name: /all/i });
    const unreadTab = screen.getByRole('tab', { name: /unread/i });
    const alertsTab = screen.getByRole('tab', { name: /alerts/i });

    expect(allTab).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(allTab, { key: 'ArrowRight' });
    expect(unreadTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Webhook delivery failed')).toBeInTheDocument();
    expect(screen.queryByText('Settlement processed')).not.toBeInTheDocument();

    fireEvent.keyDown(unreadTab, { key: 'ArrowRight' });
    expect(alertsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Webhook delivery failed')).toBeInTheDocument();
    expect(screen.getByText('FX rate alert')).toBeInTheDocument();
    expect(screen.queryByText('Settlement processed')).not.toBeInTheDocument();
  });

  it('shows empty state CTA when Unread tab has no unread notifications', async () => {
    const items: NotificationItem[] = [
      makeNotification({ id: 'n-1', type: 'settlement', title: 'Settlement processed', read: true }),
    ];

    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        notifications: items,
        preferences: DEFAULT_NOTIFICATION_PREFERENCES,
        unreadCount: 0,
      }),
    })) as unknown as typeof fetch;

    render(<NotificationsPage />);
    await screen.findByText('Settlement processed');

    fireEvent.click(screen.getByRole('tab', { name: /unread/i }));
    expect(screen.getByText("You're all caught up")).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /view all notifications/i }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /all/i })).toHaveAttribute('aria-selected', 'true');
    });
  });
});
