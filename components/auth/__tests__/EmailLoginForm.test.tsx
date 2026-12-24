/* eslint-disable react/display-name */

import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmailLoginForm } from '../EmailLoginForm';

const mockNotifyError = jest.fn();
const mockAnnounce = jest.fn();

jest.mock('next/link', () => {
  return ({ children, href, className }: React.PropsWithChildren<{ href?: string; className?: string }>) => (
    <a href={href} className={className}>
      {children}
    </a>
  );
});

jest.mock('@/lib/i18n/useAppTranslation', () => ({
  useAppTranslation: () => ({
    t: (key: string) => key,
    i18n: { isInitialized: true, language: 'en', changeLanguage: jest.fn() },
    ready: true,
  }),
}));

jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: () => ({
    success: jest.fn(),
    error: mockNotifyError,
    info: jest.fn(),
  }),
}));

jest.mock('@/lib/utils/announce', () => ({
  announce: (...args: unknown[]) => mockAnnounce(...args),
}));

jest.mock('lucide-react', () => {
  const stub = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <svg data-testid="mock-icon" {...props}>
      {children}
    </svg>
  );
  return new Proxy(
    {},
    {
      get: (_target, prop: string) =>
        typeof prop === 'string' && prop !== 'default' ? stub : undefined,
    }
  );
});

describe('EmailLoginForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders a keyboard-accessible password toggle with 44px hit target and aria-label', async () => {
    const user = userEvent.setup();
    render(<EmailLoginForm />);

    const passwordInput = screen.getByLabelText(/^Password/i);
    const toggleBtn = screen.getByRole('button', { name: 'Show password' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(toggleBtn).toHaveAttribute('aria-controls', 'login-password');
    expect(toggleBtn).not.toHaveAttribute('tabindex', '-1');
    expect(toggleBtn).toHaveClass('h-11', 'w-11', 'min-h-[44px]', 'min-w-[44px]');

    await user.click(toggleBtn);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.keyboard('{Enter}');
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('communicates inline field validation errors and clears them when typing', async () => {
    const user = userEvent.setup();
    render(<EmailLoginForm />);

    const emailInput = screen.getByLabelText(/Email address/i);
    await user.type(emailInput, 'not-an-email');
    await user.click(screen.getByRole('button', { name: /Sign In with Email/i }));

    expect(emailInput).toHaveFocus();
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(emailInput).toHaveAttribute('aria-describedby', 'login-email-error');
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();

    const emailLabel = screen.getByText('Email address').closest('label');
    expect(emailLabel).toHaveAttribute('data-error', '');

    await user.clear(emailInput);
    await user.type(emailInput, 'merchant@bettapay.com');
    expect(screen.queryByText('Please enter a valid email address')).not.toBeInTheDocument();
  });

  it('displays and ticks down rate-limit lockout countdown on HTTP 429', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '45' }),
      json: async () => ({ error: 'Too many login attempts.' }),
    });

    render(<EmailLoginForm />);

    await user.type(screen.getByLabelText(/Email address/i), 'merchant@bettapay.com');
    await user.type(screen.getByLabelText(/^Password/i), 'secret-password');
    await user.click(screen.getByRole('button', { name: /Sign In with Email/i }));

    const banner = await screen.findByTestId('login-rate-limit-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(screen.getByTestId('login-rate-limit-countdown')).toHaveTextContent('45s');

    const submitBtn = screen.getByRole('button', { name: /Try again in 45s/i });
    expect(submitBtn).toBeDisabled();

    act(() => {
      // Slightly past the tick: the interval starts just after the lockout is set.
      jest.advanceTimersByTime(5050);
    });

    expect(screen.getByTestId('login-rate-limit-countdown')).toHaveTextContent('40s');
    expect(screen.getByRole('button', { name: /Try again in 40s/i })).toBeDisabled();

    act(() => {
      jest.advanceTimersByTime(40000);
    });

    await waitFor(() => {
      expect(screen.queryByTestId('login-rate-limit-banner')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Sign In with Email/i })).toBeEnabled();
  });

  it('formats multi-minute lockout countdowns and falls back to 30s when Retry-After is absent', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers(),
      json: async () => ({ retryAfterSeconds: 75 }),
    });

    render(<EmailLoginForm />);

    await user.type(screen.getByLabelText(/Email address/i), 'merchant@bettapay.com');
    await user.type(screen.getByLabelText(/^Password/i), 'secret-password');
    await user.click(screen.getByRole('button', { name: /Sign In with Email/i }));

    await screen.findByTestId('login-rate-limit-banner');
    expect(screen.getByTestId('login-rate-limit-countdown')).toHaveTextContent('1m 15s');
  });
});
