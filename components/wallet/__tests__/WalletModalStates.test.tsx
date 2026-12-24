import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WalletModalErrorBoundary } from '../WalletModalErrorBoundary';
import { WalletModalFallback } from '../WalletModalFallback';
import { useWalletStore } from '@/lib/store/walletStore';

let shouldThrow = true;
function Bomb() {
  if (shouldThrow) throw new Error('chunk failed');
  return <p>wallet options</p>;
}

describe('wallet modal loading and error states (#1281)', () => {
  let consoleError: jest.SpyInstance;

  beforeEach(() => {
    shouldThrow = true;
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => consoleError.mockRestore());

  it('shows a cancellable loading state in the shared dialog', async () => {
    useWalletStore.setState({ walletModalOpen: true });
    render(<WalletModalFallback />);

    expect(screen.getByRole('dialog', { name: 'Connect Wallet' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading wallet options');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(useWalletStore.getState().walletModalOpen).toBe(false);
  });

  it('renders the error in a dialog with Close and Retry when it wraps the modal', async () => {
    const onOpenChange = jest.fn();
    const onRetry = jest.fn(() => {
      shouldThrow = false;
    });
    render(
      <WalletModalErrorBoundary open onOpenChange={onOpenChange} onRetry={onRetry}>
        <Bomb />
      </WalletModalErrorBoundary>,
    );

    expect(screen.getByRole('dialog', { name: 'Connect Wallet' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('chunk failed');

    // The dialog adds its own icon-only Close; the footer button comes first.
    await userEvent.click(screen.getByText('Close', { selector: '[data-slot=dialog-footer] button' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    await userEvent.click(screen.getByRole('button', { name: 'Retry Connection' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText('wallet options')).toBeInTheDocument();
  });

  it('puts nothing on the page while the modal is closed', () => {
    const { container } = render(
      <WalletModalErrorBoundary open={false} onOpenChange={jest.fn()}>
        <Bomb />
      </WalletModalErrorBoundary>,
    );

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('renders the card in place when it is already inside a dialog', () => {
    render(
      <WalletModalErrorBoundary>
        <Bomb />
      </WalletModalErrorBoundary>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry Connection' })).toBeInTheDocument();
  });
});
