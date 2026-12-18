import { render, screen } from '@testing-library/react';

import { Label } from '@/components/ui/label';

describe('Label', () => {
  it('associates with a form control via htmlFor', () => {
    render(
      <div>
        <Label htmlFor="merchant-email">Email</Label>
        <input id="merchant-email" />
      </div>
    );

    const label = screen.getByText('Email');
    expect(label).toHaveAttribute('data-slot', 'label');
    expect(label).toHaveAttribute('for', 'merchant-email');
    expect(label).toHaveClass('text-foreground', 'font-medium');
  });

  it('renders required indicator and error styling', () => {
    render(
      <Label required error>
        Settlement account
      </Label>
    );

    const label = screen.getByText('Settlement account');
    expect(label).toHaveClass('text-destructive');
    expect(label).toHaveAttribute('data-error', '');
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });
});
