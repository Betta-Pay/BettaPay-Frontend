import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import CompliancePage from '../page';

jest.mock('next/dynamic', () => () => function Charts({ events }: { events: unknown[] }) {
  return <div>charts for {events.length} events</div>;
});

jest.mock('@/components/admin/AdminAccess', () => ({
  AdminAccess: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  AdminState: ({ error, empty }: { error: Error | null; empty: boolean }) => {
    if (error) return <p role="alert">{error.message}</p>;
    return empty ? <p>empty</p> : null;
  },
}));

const incident = { type: 'fraud', createdAt: '2026-01-05T10:00:00.000Z' };
const mockResources: Record<string, { data?: unknown; error?: Error }> = {
  incidents: { data: { truncated: true, data: [
    { ...incident, id: 'inc_1', merchantId: 'm_1', severity: 'low', status: 'open', summary: 'Card testing' },
    { ...incident, id: 'inc_2', merchantId: 'm_2', severity: 'critical', status: 'resolved', summary: 'Chargeback spike' },
  ] } },
  'risk-queue': { data: { data: [{ merchantId: 'm_1', businessName: 'Acme', failedAuthCount: 4, chargebackRate: null, failureRate: 3.2, flags: ['velocity'] }] } },
  'ip-score': { data: { data: [{ ip: '10.0.0.1', score: 7, failedAttempts: 9, retryAfterUntil: null }] } },
  'failed-logins': { data: { data: [{ id: 'f_1', ip: '10.0.0.1', createdAt: '2026-01-05T10:00:00.000Z' }] } },
  suspensions: { error: new Error('Suspensions unavailable') },
  'webhook-failures': { data: { data: [] } },
};
jest.mock('@/lib/hooks/useAdminPolling', () => ({
  useAdminPolling: (key: string[]) => {
    const resource = mockResources[key[2]];
    return { data: resource.data, error: resource.error ?? null, isLoading: false, refetch: jest.fn() };
  },
}));

const openTab = (name: RegExp) => fireEvent.click(screen.getByRole('tab', { name }));
const bodyRows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);

describe('CompliancePage', () => {
  it('opens on incidents with toned severity badges and a truncation notice', () => {
    render(<CompliancePage />);

    expect(screen.getByRole('tab', { name: /Incidents/ })).toHaveAttribute('aria-selected', 'true');
    expect(bodyRows()).toHaveLength(2);
    expect(screen.getByText('critical')).toHaveClass('text-status-down');
    expect(screen.getByText('low')).toHaveClass('text-status-neutral');
    expect(screen.getByText(/partial reporting window/)).toBeInTheDocument();
  });

  it('filters incidents by severity and exports only the visible rows', () => {
    render(<CompliancePage />);
    expect(screen.getByRole('button', { name: 'Export 2 visible' })).toBeEnabled();

    fireEvent.click(screen.getByRole('combobox', { name: 'Severity' }));
    const options = screen.getAllByRole('option').map(option => option.textContent);
    expect(options).toEqual(['All', 'critical', 'low']);
    const critical = screen.getByRole('option', { name: 'critical' });
    fireEvent.pointerDown(critical);
    fireEvent.click(critical);

    expect(screen.getByText('Chargeback spike')).toBeInTheDocument();
    expect(screen.queryByText('Card testing')).not.toBeInTheDocument();
    expect(screen.getByText('Export 1 visible')).toBeInTheDocument();
  });

  it('keeps the search across tabs and clears it', () => {
    render(<CompliancePage />);
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'm_2' } });
    expect(bodyRows()).toHaveLength(1);

    openTab(/Merchant risk queue/);
    expect(screen.getByText('empty')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export 0 visible' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/merchants?merchantId=m_1');
    expect(screen.getByText('velocity')).toHaveClass('text-status-warn');
  });

  it('marks a failed source without hiding the others', () => {
    render(<CompliancePage />);
    expect(screen.getByRole('tab', { name: /Suspension history.*failed to load/ })).toBeInTheDocument();

    openTab(/Suspension history/);
    expect(screen.getByRole('alert')).toHaveTextContent('Suspensions unavailable');

    openTab(/IP reputation/);
    expect(screen.getByText('10.0.0.1')).toBeInTheDocument();
    openTab(/Authentication failures/);
    expect(screen.getByText('charts for 1 events')).toBeInTheDocument();
  });
});
