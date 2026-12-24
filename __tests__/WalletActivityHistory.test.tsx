import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WalletActivityHistory } from '@/components/wallet/WalletActivityHistory';
import { useWalletStore } from '@/lib/store/walletStore';
import { useAuthStore } from '@/lib/store/authStore';

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

// Mock tanstack virtual
jest.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 60,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, index) => ({
        index,
        key: String(index),
        size: 60,
        start: index * 60,
      })),
  }),
}));

describe('WalletActivityHistory (Issue #570)', () => {
  const originalFetch = global.fetch;

  const ACTIVE_ACCOUNT = 'GB22222222222222222222222222222222222222222222222222222222';
  const SECOND_ACCOUNT = `GA${'A'.repeat(54)}`;

  beforeEach(() => {
    jest.clearAllMocks();
    // The component reads the active account from the store (issue #761).
    useWalletStore.setState({
      address: ACTIVE_ACCOUNT,
      network: 'testnet',
    });
    useAuthStore.setState({ user: null });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('renders "Wallet not connected" empty state when no address is present', () => {
    // The store seeds an address in beforeEach so the history tests work;
    // this test exercises the no-account branch instead.
    useWalletStore.setState({ address: null });

    render(<WalletActivityHistory />, { wrapper: createWrapper() });

    expect(screen.getByText('Wallet not connected')).toBeInTheDocument();
    expect(
      screen.getByText(/Connect your Stellar wallet or provide an account address/i)
    ).toBeInTheDocument();
  });

  it('fetches on-chain payments from Horizon and displays real transactions', async () => {
    const mockRecords = [
      {
        id: 'tx_1',
        from: 'GA11111111111111111111111111111111111111111111111111111111',
        to: 'GB22222222222222222222222222222222222222222222222222222222',
        amount: '150.5000000',
        asset_type: 'credit_alphanum4',
        asset_code: 'USDC',
        created_at: new Date(Date.now() - 3600000).toISOString(),
        transaction_hash: 'abc123hash',
      },
    ];

    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        _embedded: { records: mockRecords },
      }),
    } as Response);

    render(
      <WalletActivityHistory />,
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(screen.getByText('Payment received')).toBeInTheDocument();
    });

    expect(screen.getByText('Incoming')).toBeInTheDocument();
    expect(
      screen.getByLabelText(`Wallet address: ${mockRecords[0].from}`, { selector: '[data-slot]' }),
    ).toHaveTextContent('GA1111...1111');
    expect(screen.getByText('+150.50 USDC')).toHaveClass('tabular-nums');

    expect(screen.getByText('+150.50 USDC')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View transaction on Stellar Explorer/i })).toHaveAttribute(
      'href',
      expect.stringContaining('abc123hash')
    );
  });

  it('marks sent payments as outgoing and keeps full precision on small amounts', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        _embedded: {
          records: [
            {
              id: 'tx_2',
              from: ACTIVE_ACCOUNT,
              to: SECOND_ACCOUNT,
              amount: '0.0000100',
              asset_type: 'native',
              created_at: new Date().toISOString(),
              transaction_hash: 'def456hash',
            },
          ],
        },
      }),
    } as Response);

    render(<WalletActivityHistory />, { wrapper: createWrapper() });

    expect(await screen.findByText('Outgoing')).toBeInTheDocument();
    expect(screen.getByText('-0.00001 XLM')).toBeInTheDocument();
  });

  it('follows the store when another account is selected (no prop drilling)', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ _embedded: { records: [] } }),
    } as Response);

    render(<WalletActivityHistory />, { wrapper: createWrapper() });
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());

    act(() => {
      useWalletStore.setState({ address: SECOND_ACCOUNT });
    });

    await waitFor(() => {
      const urls = (global.fetch as jest.Mock).mock.calls.map((call) => String(call[0]));
      expect(urls.some((url) => url.includes(SECOND_ACCOUNT))).toBe(true);
    });
  });

  it('renders "No wallet activity yet" when account has no on-chain payments', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        _embedded: { records: [] },
      }),
    } as Response);

    render(
      <WalletActivityHistory />,
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(screen.getByText('No wallet activity yet')).toBeInTheDocument();
    });
  });

  it('handles Horizon API errors with error message', async () => {
    global.fetch = jest.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    } as Response);

    render(
      <WalletActivityHistory />,
      { wrapper: createWrapper() },
    );

    await waitFor(() => {
      expect(screen.getByText(/Horizon error: 500 Internal Server Error/i)).toBeInTheDocument();
    });
  });
});
