import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ErrorDisplay } from '../ErrorDisplay';

describe('ErrorDisplay', () => {
  it('renders semantic destructive tokens and default message', () => {
    render(<ErrorDisplay />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass(
      'bg-status-down-bg',
      'text-status-down',
      'border-status-down-border'
    );
    expect(
      screen.getByText('Failed to load data. Please check your connection.')
    ).toBeInTheDocument();
  });

  it('renders field errors, custom title, and calls onRetry when clicked', () => {
    const onRetry = jest.fn();
    render(
      <ErrorDisplay
        variant="banner"
        title="Unable to load settlements"
        message="The request failed."
        errors={{ amount: 'Must be positive', currency: 'Unsupported asset' }}
        onRetry={onRetry}
        retryLabel="Retry Request"
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-variant', 'banner');
    expect(screen.getByText('Unable to load settlements')).toBeInTheDocument();
    expect(screen.getByText('The request failed.')).toBeInTheDocument();
    expect(screen.getByText(/must be positive/i)).toBeInTheDocument();
    expect(screen.getByText(/unsupported asset/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry request/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('toggles collapsible diagnostic details and request ID', () => {
    render(
      <ErrorDisplay
        message="Gateway timeout"
        requestId="req_987654"
        details="HTTP 504 from horizon-testnet"
      />
    );

    const toggle = screen.getByRole('button', { name: /diagnostic details/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('req_987654')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('req_987654')).toBeInTheDocument();
    expect(screen.getByText('HTTP 504 from horizon-testnet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /hide diagnostic details/i }));
    expect(screen.queryByText('req_987654')).not.toBeInTheDocument();
  });

  it('omits the diagnostic disclosure when neither requestId nor details is provided', () => {
    render(<ErrorDisplay message="Network error" />);
    expect(
      screen.queryByRole('button', { name: /diagnostic details/i })
    ).not.toBeInTheDocument();
  });
});
