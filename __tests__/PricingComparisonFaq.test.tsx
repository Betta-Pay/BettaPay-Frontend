import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComparisonTable } from '@/components/pricing/ComparisonTable';
import { FAQ } from '@/components/pricing/FAQ';
import { COMPARISON_ROWS, PRICING_TIERS } from '@/lib/pricing';

describe('ComparisonTable', () => {
  it('renders a focusable horizontal scroll region with every tier column', () => {
    render(<ComparisonTable />);

    const region = screen.getByRole('region', { name: /feature comparison table/i });
    expect(region).toHaveClass('overflow-auto');
    expect(region).toHaveAttribute('tabindex', '0');

    expect(screen.getByRole('columnheader', { name: 'Features' })).toBeInTheDocument();
    for (const tier of PRICING_TIERS) {
      expect(screen.getByRole('columnheader', { name: tier.name })).toBeInTheDocument();
    }
  });

  it('keeps the feature column and header row sticky', () => {
    render(<ComparisonTable />);

    const corner = screen.getByRole('columnheader', { name: 'Features' });
    expect(corner).toHaveClass('sticky', 'left-0', 'top-0');

    for (const row of COMPARISON_ROWS) {
      const featureHeader = screen.getByRole('rowheader', { name: row.feature });
      expect(featureHeader).toHaveClass('sticky', 'left-0');
    }
  });

  it('renders accessible included and not-included indicators', () => {
    render(<ComparisonTable />);

    expect(screen.getAllByLabelText('Included').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Not included').length).toBeGreaterThan(0);
  });
});

describe('FAQ', () => {
  it('renders every question as an accordion trigger', () => {
    render(<FAQ />);

    expect(screen.getAllByRole('button')).toHaveLength(12);
    expect(
      screen.getByRole('button', { name: /what currencies does bettapay support/i }),
    ).toBeInTheDocument();
  });

  it('reveals the answer when a question is expanded', async () => {
    const user = userEvent.setup();
    render(<FAQ />);

    const trigger = screen.getByRole('button', {
      name: /what currencies does bettapay support/i,
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Settlements are paid out in Nigerian Naira/i)).toBeVisible();
  });

  it('emits FAQPage structured data for search engines', () => {
    const { container } = render(<FAQ />);

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();

    const data = JSON.parse(script?.textContent ?? '{}');
    expect(data['@type']).toBe('FAQPage');
    expect(data.mainEntity).toHaveLength(12);
  });
});
