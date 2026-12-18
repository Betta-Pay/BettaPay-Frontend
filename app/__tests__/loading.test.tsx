import React from 'react';
import { render, screen } from '@testing-library/react';
import RootLoading from '../loading';
import AuthLoading from '../auth/loading';

describe('Loading skeleton screens', () => {
  it('renders RootLoading with accessible status landmark and card grid skeleton', () => {
    const { container } = render(<RootLoading />);

    const status = screen.getByRole('status', { name: /loading page/i });
    expect(status).toBeInTheDocument();
    expect(screen.getByText('Loading page...')).toHaveClass('sr-only');
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(6);
  });

  it('renders AuthLoading with accessible status landmark matching auth card proportions', () => {
    const { container } = render(<AuthLoading />);

    const status = screen.getByRole('status', { name: /loading authentication/i });
    expect(status).toBeInTheDocument();
    expect(status).toHaveClass('w-full');
    expect(screen.getByText('Loading authentication...')).toHaveClass('sr-only');
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });
});
