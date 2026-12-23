import React from 'react';
import { render, screen } from '@testing-library/react';
import { TransactionTimeline, buildTimeline } from '../TransactionTimeline';

const base = { status: 'completed', txHash: 'abc', createdAt: '2026-08-01T00:00:00.000Z' };
const batch = (status: string) => ({
  id: 'b1',
  status,
  paymentCount: 2,
  amountUsdc: 10,
  createdAt: '2026-08-02T00:00:00.000Z',
});
const states = (...args: Parameters<typeof buildTimeline>) =>
  buildTimeline(...args).map((s) => s.state);

describe('TransactionTimeline (issue #1278)', () => {
  it.each([
    ['pending', ['done', 'waiting', 'upcoming']],
    ['processing', ['done', 'active', 'upcoming']],
    ['completed', ['done', 'done', 'waiting']],
    ['success', ['done', 'done', 'waiting']],
    ['failed', ['done', 'failed']],
    ['expired', ['done', 'expired']],
  ])('maps a %s payment', (status, expected) => {
    expect(states({ ...base, status })).toEqual(expected);
  });

  it.each([
    ['created', 'active'],
    ['completed', 'done'],
    ['failed', 'failed'],
    ['completed_with_failures', 'waiting'],
  ])('maps a %s settlement batch', (status, expected) => {
    expect(states({ ...base, settlementBatch: batch(status) })[2]).toBe(expected);
  });

  it('announces step state in text, not colour alone', () => {
    render(<TransactionTimeline transaction={{ ...base, status: 'failed' }} />);
    const list = screen.getByRole('list', { name: /status timeline/i });
    expect(list).toHaveTextContent('Payment failed (Failed)');
    expect(list).not.toHaveTextContent(/settle/i);
  });
});
