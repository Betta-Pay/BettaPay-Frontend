import React from 'react';
import { render, screen } from '@testing-library/react';
import { QuickActions } from '@/components/dashboard/QuickActions';

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe('QuickActions', () => {
  it('renders all four quick action links', () => {
    render(<QuickActions />);

    expect(screen.getByText('Quick Actions')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create payment link/i })).toHaveAttribute('href', '/payments');
    expect(screen.getByRole('link', { name: /view transactions/i })).toHaveAttribute('href', '/transactions');
    expect(screen.getByRole('link', { name: /settle funds/i })).toHaveAttribute('href', '/settlement');
    expect(screen.getByRole('link', { name: /check fx rate/i })).toHaveAttribute('href', '/fx');
  });

  it('uses semantic tokens rather than hardcoded palette classes', () => {
    const { container } = render(<QuickActions />);
    const html = container.innerHTML;
    expect(html).not.toMatch(/\b(bg|text|border)-(blue|emerald|purple|amber)-\d+/);
  });
});
