import React from 'react';
import { render, screen } from '@testing-library/react';
import { PageHeader } from '../PageHeader';

describe('PageHeader', () => {
  it('renders title, eyebrow/preTitle, description, breadcrumb, and actions', () => {
    render(
      <PageHeader
        breadcrumb={
          <nav aria-label="Breadcrumb">
            <span>Dashboard</span> / <span>Payments</span>
          </nav>
        }
        preTitle="Merchant"
        title="Payment Links"
        description="Create and manage payment links."
        actions={<button type="button">New Link</button>}
      />
    );

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
    expect(screen.getByText('Merchant')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Payment Links' })).toBeInTheDocument();
    expect(screen.getByText('Create and manage payment links.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Link' })).toBeInTheDocument();
  });

  it('prefers eyebrow prop when provided alongside preTitle', () => {
    render(<PageHeader preTitle="Legacy" eyebrow="Operations" title="Alerts" />);

    expect(screen.getByText('Operations')).toBeInTheDocument();
    expect(screen.queryByText('Legacy')).not.toBeInTheDocument();
  });

  it('applies responsive stacking and wrapping classes for mobile and desktop viewports', () => {
    const { container } = render(
      <PageHeader
        title="Very Long Responsive Heading"
        actions={
          <>
            <button type="button">Export</button>
            <button type="button">Create</button>
          </>
        }
      />
    );

    const actionsSlot = container.querySelector('[data-slot="page-header-actions"]');
    expect(actionsSlot).toHaveClass('flex-wrap', 'w-full', 'sm:w-auto', 'sm:flex-nowrap');

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveClass('text-2xl', 'sm:text-3xl', 'break-words');
  });
});
