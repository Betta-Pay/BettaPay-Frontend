import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { EmptyState } from '@/components/shared/EmptyState';

jest.mock('@/lib/utils', () => ({
  cn: (...classes: (string | undefined | false | null)[]) =>
    classes.filter(Boolean).join(' '),
}));

jest.mock('@/components/ui/button', () => {
  const React = require('react');
  const Button = React.forwardRef(
    (
      {
        className,
        children,
        onClick,
        variant: _variant,
        size: _size,
        ...props
      }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
        variant?: string;
        size?: string;
      },
      ref: React.Ref<HTMLButtonElement>,
    ) => (
      <button ref={ref} className={className} onClick={onClick} {...props}>
        {children}
      </button>
    ),
  );
  Button.displayName = 'Button';
  return { Button };
});

const MockIcon = React.forwardRef(function MockIconInner(
  { className }: { className?: string },
  _ref: React.Ref<SVGSVGElement>,
) {
  return <svg data-testid="mock-icon" className={className} />;
});
MockIcon.displayName = 'MockIcon';

describe('EmptyState', () => {
  it('renders the title', () => {
    render(<EmptyState icon={MockIcon} title="No data found" />);
    expect(screen.getByText('No data found')).toBeInTheDocument();
  });

  it('renders the description when provided', () => {
    render(
      <EmptyState
        icon={MockIcon}
        title="No data"
        description="There is nothing to show here."
      />,
    );
    expect(screen.getByText('There is nothing to show here.')).toBeInTheDocument();
  });

  it('does not render description when not provided', () => {
    render(<EmptyState icon={MockIcon} title="No data" />);
    expect(screen.queryByText('There is nothing to show here.')).not.toBeInTheDocument();
  });

  it('renders the icon inside an aria-hidden badge', () => {
    const { container } = render(<EmptyState icon={MockIcon} title="Empty" />);
    expect(screen.getByTestId('mock-icon')).toBeInTheDocument();
    const badge = container.querySelector('[data-slot="empty-state-icon"]');
    expect(badge).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders a custom illustration instead of the icon badge when provided', () => {
    const { container } = render(
      <EmptyState
        icon={MockIcon}
        illustration={<div data-testid="custom-illustration" />}
        title="Illustrated empty state"
      />,
    );
    expect(screen.getByTestId('custom-illustration')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-icon')).not.toBeInTheDocument();
    const slot = container.querySelector('[data-slot="empty-state-illustration"]');
    expect(slot).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders the primary CTA button when action is provided', () => {
    const onClick = jest.fn();
    render(
      <EmptyState
        icon={MockIcon}
        title="Empty"
        action={{ label: 'Create Something', onClick }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Create Something' });
    expect(button).toBeInTheDocument();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does not render CTA button when action is not provided', () => {
    render(<EmptyState icon={MockIcon} title="Empty" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders secondary action and custom actions slot', () => {
    const onSecondary = jest.fn();
    render(
      <EmptyState
        icon={MockIcon}
        title="Empty"
        action={{ label: 'Primary', onClick: jest.fn() }}
        secondaryAction={{ label: 'Secondary', onClick: onSecondary }}
        actions={<a href="/docs">Read docs</a>}
      />,
    );
    const secondaryBtn = screen.getByRole('button', { name: 'Secondary' });
    expect(secondaryBtn).toBeInTheDocument();
    fireEvent.click(secondaryBtn);
    expect(onSecondary).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Read docs' })).toBeInTheDocument();
  });

  it('has role="status" and accessible label', () => {
    render(<EmptyState icon={MockIcon} title="Empty" />);
    const status = screen.getByRole('status');
    expect(status).toBeInTheDocument();
    expect(status).toHaveAttribute('aria-label', 'Empty');
  });

  it('applies compact styles when compact is true or size="compact"', () => {
    const { container, rerender } = render(
      <EmptyState icon={MockIcon} title="Compact" compact />,
    );
    let statusDiv = container.querySelector('[role="status"]');
    expect(statusDiv?.className).toContain('py-6');
    expect(statusDiv).toHaveAttribute('data-size', 'compact');

    rerender(<EmptyState icon={MockIcon} title="Compact" size="compact" />);
    statusDiv = container.querySelector('[role="status"]');
    expect(statusDiv?.className).toContain('py-6');
    expect(statusDiv).toHaveAttribute('data-size', 'compact');
  });

  it('renders card variant framing when variant="card"', () => {
    const { container } = render(
      <EmptyState icon={MockIcon} title="Card empty" variant="card" />,
    );
    const statusDiv = container.querySelector('[role="status"]');
    expect(statusDiv).toHaveAttribute('data-variant', 'card');
    expect(statusDiv?.className).toContain('border-dashed');
  });

  it('wraps in a full-width table row when colSpan is provided', () => {
    const { container } = render(
      <table>
        <tbody>
          <EmptyState
            icon={MockIcon}
            title="No table rows"
            description="Adjust filters to view records."
            colSpan={5}
          />
        </tbody>
      </table>,
    );
    const row = container.querySelector('tbody > tr[data-slot="empty-state-row"]');
    const cell = row?.querySelector('td');
    expect(row).toBeInTheDocument();
    expect(cell).toHaveAttribute('colspan', '5');
    const statusDiv = cell?.querySelector('[role="status"]');
    expect(statusDiv).toHaveAttribute('data-variant', 'table');
    expect(statusDiv).toHaveAttribute('data-size', 'compact');
  });

  it('applies custom className', () => {
    const { container } = render(
      <EmptyState icon={MockIcon} title="Custom" className="custom-class" />,
    );
    const statusDiv = container.querySelector('[role="status"]');
    expect(statusDiv?.className).toContain('custom-class');
  });
});
