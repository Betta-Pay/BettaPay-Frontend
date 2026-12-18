import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

jest.mock('@/components/ui/button', () => jest.requireActual('@/components/ui/button'));
jest.mock('@/components/ui/input', () => jest.requireActual('@/components/ui/input'));

import { AuthButton } from '../AuthButton';
import { AuthInput } from '../AuthInput';
import { AuthLabel } from '../AuthLabel';
import { AuthSelectTrigger, AuthSelectContent } from '../AuthSelect';
import { Select, SelectItem, SelectValue } from '@/components/ui/select';

describe('Auth form primitives alignment with core UI tokens', () => {
  describe('AuthButton', () => {
    it('uses core Button tokens including primary-foreground contrast, height, radius, and focus ring', () => {
      render(<AuthButton>Sign In</AuthButton>);

      const button = screen.getByRole('button', { name: 'Sign In' });
      expect(button).toHaveAttribute('data-slot', 'button');
      expect(button).toHaveClass(
        'w-full',
        'h-11',
        'rounded-lg',
        'bg-primary',
        'text-primary-foreground',
        'hover:bg-primary-hover',
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'aria-invalid:border-destructive'
      );
      expect(button).not.toHaveClass('text-white', 'border-0', 'rounded-xl', 'h-12');
    });

    it('supports size variants, loading state, and ref forwarding', () => {
      const ref = React.createRef<HTMLButtonElement>();
      const { rerender } = render(
        <AuthButton ref={ref} size="lg">
          Continue
        </AuthButton>
      );

      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
      expect(screen.getByRole('button', { name: 'Continue' })).toHaveClass('h-12');

      rerender(
        <AuthButton loading loadingText="Signing in...">
          Continue
        </AuthButton>
      );
      const loadingBtn = screen.getByRole('button', { name: /signing in/i });
      expect(loadingBtn).toBeDisabled();
      expect(loadingBtn).toHaveAttribute('aria-busy', 'true');
    });
  });

  describe('AuthInput', () => {
    it('matches core Input border, height, radius, focus ring, and error tokens', () => {
      const ref = React.createRef<HTMLInputElement>();
      render(<AuthInput ref={ref} aria-label="Email" invalid />);

      const input = screen.getByLabelText('Email');
      expect(ref.current).toBe(input);
      expect(input).toHaveAttribute('data-slot', 'input');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveClass(
        'h-11',
        'rounded-lg',
        'border-input',
        'bg-background',
        'dark:bg-card',
        'focus-visible:border-ring',
        'focus-visible:ring-3',
        'aria-invalid:border-destructive'
      );
      expect(input).not.toHaveClass('h-12', 'rounded-xl', 'border-border', 'focus-visible:ring-1');
    });

    it('supports inputSize variants and trailing adornments', () => {
      render(
        <AuthInput
          aria-label="Password"
          inputSize="lg"
          trailingIcon={<span data-testid="toggle-slot">Toggle</span>}
        />
      );

      const input = screen.getByLabelText('Password');
      expect(input).toHaveClass('h-12', 'pe-10');
      expect(screen.getByTestId('toggle-slot')).toBeInTheDocument();
    });
  });

  describe('AuthLabel', () => {
    it('matches core Label typography and supports error and required states', () => {
      const ref = React.createRef<HTMLLabelElement>();
      render(
        <AuthLabel ref={ref} htmlFor="field" error required>
          Email address
        </AuthLabel>
      );

      const label = screen.getByText('Email address').closest('label');
      expect(ref.current).toBe(label);
      expect(label).toHaveAttribute('data-slot', 'label');
      expect(label).toHaveAttribute('data-error', '');
      expect(label).toHaveClass('text-sm', 'font-medium', 'text-destructive');
      expect(label).not.toHaveClass('uppercase', 'text-muted-foreground');
      expect(screen.getByText('*')).toBeInTheDocument();
    });
  });

  describe('AuthSelect', () => {
    it('aligns trigger border, height, focus ring, and error tokens with SelectTrigger', () => {
      render(
        <Select value="NGN">
          <AuthSelectTrigger aria-label="Currency" invalid data-testid="auth-select-trigger">
            <SelectValue placeholder="Select currency" />
          </AuthSelectTrigger>
          <AuthSelectContent>
            <SelectItem value="NGN">NGN</SelectItem>
          </AuthSelectContent>
        </Select>
      );

      const trigger = screen.getByTestId('auth-select-trigger');
      expect(trigger).toHaveAttribute('data-slot', 'select-trigger');
      expect(trigger).toHaveAttribute('aria-invalid', 'true');
      expect(trigger).toHaveClass(
        'w-full',
        'h-11',
        'rounded-lg',
        'border-input',
        'bg-background',
        'dark:bg-card',
        'focus-visible:border-ring',
        'focus-visible:ring-3',
        'aria-invalid:border-destructive'
      );
      expect(trigger).not.toHaveClass('h-12', 'rounded-xl', 'border-border', 'focus:ring-1');
    });

    it('renders AuthSelectContent with core popover surface tokens', async () => {
      const user = userEvent.setup();
      render(
        <Select>
          <AuthSelectTrigger aria-label="Country">
            <SelectValue placeholder="Select country" />
          </AuthSelectTrigger>
          <AuthSelectContent>
            <SelectItem value="NG">Nigeria</SelectItem>
          </AuthSelectContent>
        </Select>
      );

      await user.click(screen.getByRole('combobox', { name: 'Country' }));
      await screen.findByText('Nigeria');

      const popup = document.querySelector('[data-slot="select-content"]');
      expect(popup).toBeInTheDocument();
      expect(popup).toHaveClass('bg-popover', 'text-popover-foreground', 'border-border');
      expect(popup).not.toHaveClass('bg-card');
    });
  });
});
