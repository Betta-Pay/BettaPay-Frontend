import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MagicLinkForm } from '../MagicLinkForm';

const mockAnnounce = jest.fn();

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

describe('MagicLinkForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('expands into the input state with focused email input and validates inline errors', async () => {
    const user = userEvent.setup();
    render(<MagicLinkForm />);

    const trigger = screen.getByRole('button', { name: /Email me a magic link/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    const input = screen.getByLabelText(/Email address/i);
    expect(input).toHaveFocus();
    expect(screen.getByTestId('magic-link-input-form')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send link' }));
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'magic-link-email-error');
    expect(screen.getByText('Email address is required.')).toBeInTheDocument();
  });

  it('transitions to sent confirmation card with resend cooldown and supports resending', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, expiresInSeconds: 900 }),
    });

    render(<MagicLinkForm />);

    await user.click(screen.getByRole('button', { name: /Email me a magic link/i }));
    await user.type(screen.getByLabelText(/Email address/i), 'merchant@bettapay.com');
    await user.click(screen.getByRole('button', { name: 'Send link' }));

    const sentCard = await screen.findByTestId('magic-link-sent-card');
    expect(sentCard).toHaveAttribute('role', 'status');
    expect(screen.getByText('Check your inbox')).toBeInTheDocument();
    expect(screen.getByText('merchant@bettapay.com')).toBeInTheDocument();

    const resendBtn = screen.getByTestId('magic-link-resend-button');
    expect(resendBtn).toBeDisabled();
    expect(resendBtn).toHaveTextContent('Resend link in 60s');

    act(() => {
      jest.advanceTimersByTime(60000);
    });

    await waitFor(() => {
      expect(screen.getByTestId('magic-link-resend-button')).toBeEnabled();
    });
    expect(screen.getByTestId('magic-link-resend-button')).toHaveTextContent('Resend link');

    await user.click(screen.getByTestId('magic-link-resend-button'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByTestId('magic-link-resend-button')).toBeDisabled();
    expect(screen.getByTestId('magic-link-resend-button')).toHaveTextContent('Resend link in 60s');
    // Flush before restoring real timers: React's scheduler runs on setTimeout
    // here, and work left on a discarded fake timer would hang the next test.
    act(() => {
      jest.runOnlyPendingTimers();
    });
  });

  it('returns cleanly to input state when switching email or cancelling', async () => {
    const user = userEvent.setup();

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, expiresInSeconds: 600 }),
    });

    render(<MagicLinkForm />);

    await user.click(screen.getByRole('button', { name: /Email me a magic link/i }));
    await user.type(screen.getByLabelText(/Email address/i), 'merchant@bettapay.com');
    await user.click(screen.getByRole('button', { name: 'Send link' }));

    await screen.findByTestId('magic-link-sent-card');
    await user.click(screen.getByRole('button', { name: 'Use a different email' }));

    expect(screen.getByTestId('magic-link-input-form')).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/i)).toHaveValue('merchant@bettapay.com');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: /Email me a magic link/i })).toBeInTheDocument();
  });
});
