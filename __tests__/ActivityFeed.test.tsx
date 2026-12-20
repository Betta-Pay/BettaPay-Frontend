import React from 'react';
import { render, screen } from '@testing-library/react';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';

const mockUseActivityFeed = jest.fn();

jest.mock('@/lib/hooks/useActivityFeed', () => ({
  useActivityFeed: (...args: unknown[]) => mockUseActivityFeed(...args),
}));

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const sampleEvents = [
  {
    id: 'evt-1',
    type: 'payment_received',
    title: 'Payment received',
    description: '$250.00 USDC from Acme',
    timestamp: new Date().toISOString(),
    detailHref: '/transactions/evt-1',
  },
  {
    id: 'evt-2',
    type: 'settlement_initiated',
    title: 'Settlement initiated',
    description: '₦380,000 to GTBank',
    timestamp: new Date(Date.now() - 120_000).toISOString(),
    detailHref: '/settlement/evt-2',
  },
  {
    id: 'evt-3',
    type: 'webhook_delivered',
    title: 'Webhook delivered',
    description: 'payment.completed → 200 OK',
    timestamp: new Date(Date.now() - 300_000).toISOString(),
    detailHref: '/developers',
  },
  {
    id: 'evt-4',
    type: 'api_key_used',
    title: 'API key used',
    description: 'pk_live_****1234',
    timestamp: new Date(Date.now() - 600_000).toISOString(),
    detailHref: '/developers',
  },
];

describe('ActivityFeed', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders live SSE badge, tabular-nums timestamps, and zero hardcoded palette classes', () => {
    mockUseActivityFeed.mockReturnValue({
      events: sampleEvents,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      connectionStatus: 'connected',
      loadMore: jest.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    });

    const { container } = render(<ActivityFeed />);

    expect(screen.getByLabelText('Live connection')).toHaveTextContent('Live');
    expect(screen.getByText('Payment received')).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/\b(bg|text|border)-(emerald|blue|purple|amber|green|yellow|red)-\d+/);
    expect(container.querySelectorAll('.tabular-nums').length).toBeGreaterThanOrEqual(sampleEvents.length);
  });

  it('renders polling badge and banner when real-time stream is unavailable', () => {
    mockUseActivityFeed.mockReturnValue({
      events: sampleEvents,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      connectionStatus: 'polling',
      loadMore: jest.fn(),
      hasNextPage: false,
      isFetchingNextPage: false,
    });

    const { container } = render(<ActivityFeed />);

    expect(screen.getByLabelText('Polling mode')).toHaveTextContent('Polling');
    expect(screen.getByText(/real-time stream unavailable/i)).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/\b(bg|text|border)-(emerald|blue|purple|amber|green|yellow|red)-\d+/);
  });
});
