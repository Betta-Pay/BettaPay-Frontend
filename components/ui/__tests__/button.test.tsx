import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('@/components/ui/button', () => jest.requireActual('../button'));

import { Button } from '@/components/ui';

describe('Button', () => {
  it('renders a default button with accessible text', () => {
    render(<Button>Continue</Button>);

    const button = screen.getByRole('button', { name: /continue/i });

    expect(button).toBeInTheDocument();
    expect(button).toHaveAttribute('data-slot', 'button');
    expect(button).toHaveClass('bg-primary');
  });

  it('applies the outline variant classes', () => {
    render(<Button variant="outline">Outline</Button>);

    expect(screen.getByRole('button', { name: /outline/i })).toHaveClass('border-border');
  });

  it('applies the ghost variant classes', () => {
    render(<Button variant="ghost">Ghost</Button>);

    expect(screen.getByRole('button', { name: /ghost/i })).toHaveClass('hover:bg-muted');
  });

  it('applies the destructive variant classes', () => {
    render(<Button variant="destructive">Delete</Button>);

    expect(screen.getByRole('button', { name: /delete/i })).toHaveClass('text-destructive');
  });

  it('handles button click interactions', async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(<Button onClick={handleClick}>Click me</Button>);

    await user.click(screen.getByRole('button', { name: /click me/i }));

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('does not fire click handlers when disabled', async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(
      <Button disabled onClick={handleClick}>
        Disabled
      </Button>
    );

    const button = screen.getByRole('button', { name: /disabled/i });

    await user.click(button);

    expect(button).toBeDisabled();
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('supports aria-invalid and custom data attributes', () => {
    render(
      <Button aria-invalid="true" data-testid="custom-button">
        Invalid
      </Button>
    );

    const button = screen.getByTestId('custom-button');

    expect(button).toHaveAttribute('aria-invalid', 'true');
    expect(button).toHaveClass('aria-invalid:border-destructive');
  });

  it('harmonizes xs, sm, default, and lg height classes', () => {
    const { rerender } = render(<Button size="xs">XS</Button>);
    expect(screen.getByRole('button', { name: 'XS' })).toHaveClass('h-8');

    rerender(<Button size="sm">SM</Button>);
    expect(screen.getByRole('button', { name: 'SM' })).toHaveClass('h-9');

    rerender(<Button size="default">Default</Button>);
    expect(screen.getByRole('button', { name: 'Default' })).toHaveClass('h-11');

    rerender(<Button size="lg">LG</Button>);
    expect(screen.getByRole('button', { name: 'LG' })).toHaveClass('h-12');
  });

  it('disables interaction and renders a spinner when loading', async () => {
    const user = userEvent.setup();
    const handleClick = jest.fn();

    render(
      <Button loading loadingText="Submitting..." onClick={handleClick}>
        Submit
      </Button>
    );

    const button = screen.getByRole('button', { name: /submitting/i });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button.querySelector('[data-slot="button-spinner"]')).toBeInTheDocument();

    await user.click(button);
    expect(handleClick).not.toHaveBeenCalled();
  });

  it('replaces icon-only button content with a centered spinner while loading', () => {
    render(
      <Button size="icon" loading aria-label="Refreshing">
        <span data-testid="icon-child">R</span>
      </Button>
    );

    const button = screen.getByRole('button', { name: 'Refreshing' });
    expect(button.querySelector('[data-slot="button-spinner"]')).toBeInTheDocument();
    expect(screen.queryByTestId('icon-child')).not.toBeInTheDocument();
  });
});
