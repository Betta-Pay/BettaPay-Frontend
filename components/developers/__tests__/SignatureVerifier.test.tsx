import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { SignatureVerifier } from '../SignatureVerifier';

jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: () => ({
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  }),
}));

describe('SignatureVerifier', () => {
  it('verifies the generated sample signature', async () => {
    render(<SignatureVerifier />);

    fireEvent.click(screen.getByRole('button', { name: /Simulate signed webhook/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Signature verified');
    });
  });

  it('shows a mismatch with the first differing character for a tampered payload', async () => {
    render(<SignatureVerifier />);

    fireEvent.click(screen.getByRole('button', { name: /Simulate tampered payload/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Signature mismatch');
    });
    expect(screen.getByRole('status')).toHaveTextContent(/First differing character:/);
  });

  it('labels each outcome with its own badge', async () => {
    render(<SignatureVerifier />);

    fireEvent.click(screen.getByRole('button', { name: /Simulate signed webhook/i }));
    expect(await screen.findByText('Verified')).toBeInTheDocument();
    expect(screen.queryByText('Invalid')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Simulate tampered payload/i }));
    expect(await screen.findByText('Invalid')).toBeInTheDocument();
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('drops the verdict when an input changes after verifying', async () => {
    render(<SignatureVerifier />);

    fireEvent.click(screen.getByRole('button', { name: /Simulate signed webhook/i }));
    await screen.findByText('Verified');

    fireEvent.change(screen.getByLabelText('Raw payload'), { target: { value: '{}' } });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
