import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import FxRateChart, {
  FxTooltip,
  filterByRange,
  type FxRatePoint,
} from '@/components/charts/FxRateChart';

// recharts measures its container before painting; jsdom reports 0x0, so render
// the chart subtree directly (same harness as ChartsAccessibility.test.tsx).
jest.mock('recharts', () => {
  const OriginalModule = jest.requireActual('recharts');
  return {
    ...OriginalModule,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div className="recharts-responsive-container">{children}</div>
    ),
  };
});

const live: FxRatePoint[] = [
  { date: 'Mar 3', rate: 1580 },
  { date: 'Mar 4', rate: 1592 },
];

describe('FxRateChart rate history fallback (issue #1136)', () => {
  it('renders no fabricated rates when the caller supplies no data', () => {
    render(<FxRateChart />);

    expect(screen.getByText('No rate history available')).toBeInTheDocument();
    expect(screen.queryByText('Jan 7')).not.toBeInTheDocument();
    expect(screen.queryByText('₦1,480')).not.toBeInTheDocument();
  });

  it('shows the unavailable state, not an error, for an empty history array', () => {
    render(<FxRateChart data={[]} />);

    expect(screen.getByText('No rate history available')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the accessible region label for the pair when history is missing', () => {
    render(<FxRateChart data={[]} pairLabel="EURC/NGN" currency="NGN" />);

    expect(
      screen.getByRole('region', { name: /eurc to ngn exchange rate chart/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('No rate history available')).toBeInTheDocument();
  });

  it('treats a series of unreadable values as missing history', () => {
    render(<FxRateChart data={[{ date: 'Mar 3', rate: Number.NaN }]} />);

    expect(screen.getByText('No rate history available')).toBeInTheDocument();
  });

  it('renders the live series untouched', () => {
    render(<FxRateChart data={live} />);

    expect(screen.queryByText('No rate history available')).not.toBeInTheDocument();
    expect(screen.getByRole('table', { name: /usdc to ngn exchange rate data table/i })).toBeInTheDocument();
    expect(screen.getByText('Mar 3')).toBeInTheDocument();
    expect(screen.getByText('₦1,580')).toBeInTheDocument();
    expect(screen.getByText('₦1,592')).toBeInTheDocument();
  });

  it('renders the fetch error with a working retry', () => {
    const onRetry = jest.fn();
    render(<FxRateChart data={[]} error="Rates feed unavailable" onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Rates feed unavailable');
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('FxRateChart ranges, stats and tooltip (issue #1284)', () => {
  const dated: FxRatePoint[] = [
    { date: '2026-01-01', rate: 1400 },
    { date: '2026-03-01', rate: 1500 },
    { date: '2026-03-28', rate: 1600 },
    { date: '2026-03-30', rate: 1700 },
  ];
  const stat = (label: string) => screen.getByText(label).nextElementSibling;

  it('summarises high, low and average for the visible range', () => {
    render(<FxRateChart data={dated} />);

    expect(stat('High')).toHaveTextContent('₦1,700.00');
    expect(stat('Low')).toHaveTextContent('₦1,400.00');
    expect(stat('Average')).toHaveTextContent('₦1,550.00');

    fireEvent.click(screen.getByRole('button', { name: 'Last 7 days' }));

    expect(screen.getByRole('button', { name: 'Last 7 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(stat('Low')).toHaveTextContent('₦1,600.00');
    expect(stat('Average')).toHaveTextContent('₦1,650.00');
    expect(screen.queryByText('Jan 1, 2026')).not.toBeInTheDocument();
  });

  it('measures ranges from the newest point', () => {
    expect(filterByRange(dated, '7D')).toHaveLength(2);
    expect(filterByRange(dated, '30D')).toHaveLength(3);
    expect(filterByRange(dated, 'All')).toBe(dated);
  });

  it('hides range controls when labels carry no real date', () => {
    render(<FxRateChart data={live} />);
    expect(screen.queryByRole('group', { name: 'Time range' })).not.toBeInTheDocument();
  });

  it('switches to the accessible table view', () => {
    render(<FxRateChart data={dated} />);
    fireEvent.click(screen.getByRole('button', { name: 'Table view' }));
    expect(screen.getByRole('cell', { name: 'Mar 30, 2026' })).toBeVisible();
  });

  it('formats tooltip rates and drops empty series', () => {
    render(
      <FxTooltip
        active
        label="2026-03-30"
        payload={[
          { value: 1585.5, name: 'USDC/NGN', dataKey: 'rate' },
          { value: null as unknown as number, name: 'XLM/NGN', dataKey: 'secondaryRate' },
        ]}
      />,
    );
    expect(screen.getByText('Mar 30, 2026')).toBeInTheDocument();
    expect(screen.getByText('₦1,585.50')).toHaveClass('tabular-nums');
    expect(screen.queryByText('XLM/NGN')).not.toBeInTheDocument();
  });
});
