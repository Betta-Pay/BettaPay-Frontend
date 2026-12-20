import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QRCode, QRCodeModal } from '../QRCode';
import { useNotify } from '@/lib/hooks/useNotify';

jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: jest.fn(() => ({
    success: jest.fn(),
    error: jest.fn(),
  })),
}));

describe('QRCode Component', () => {
  const testUrl = 'https://betta.pay/pay/link_123';

  it('renders QR code canvas when value is provided', () => {
    const { container } = render(<QRCode value={testUrl} size={250} className="custom-qr" />);
    
    const wrapper = screen.getByRole('img');
    expect(wrapper).toBeInTheDocument();
    expect(wrapper).toHaveAttribute('aria-label', `QR code for ${testUrl}`);
    expect(container.querySelector('canvas')).toBeInTheDocument();
    // custom-qr is applied to the outer wrapper (flex container) per component implementation
    expect(container.querySelector('.custom-qr')).toBeInTheDocument();
  });

  it('renders title in aria-label when title prop is provided', () => {
    render(<QRCode value={testUrl} title="Consulting Fee" />);
    
    const wrapper = screen.getByRole('img');
    expect(wrapper).toHaveAttribute('aria-label', 'QR code for Consulting Fee');
  });

  it('renders fallback when value is empty', () => {
    render(<QRCode value="" size={200} />);
    
    expect(screen.getByText('No link provided')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Empty QR Code');
  });
});

describe('QRCodeModal Component', () => {
  const testUrl = 'https://betta.pay/pay/link_456';
  const testTitle = 'E-commerce Checkout';
  const mockOnOpenChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders modal dialog content when open is true', () => {
    render(
      <QRCodeModal
        open={true}
        onOpenChange={mockOnOpenChange}
        value={testUrl}
        title={testTitle}
        amountUsdc={49.99}
      />
    );

    expect(screen.getByText(testTitle)).toBeInTheDocument();
    expect(screen.getByText(testUrl)).toBeInTheDocument();
    expect(screen.getByText('Amount: 49.99 USDC')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /PNG/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /SVG/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Print/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Share/i })).toBeInTheDocument();
  });

  it('copies link to clipboard when copy button is clicked', async () => {
    const mockSuccess = jest.fn();
    (useNotify as jest.Mock).mockReturnValue({ success: mockSuccess, error: jest.fn() });

    const writeTextMock = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, {
      clipboard: {
        writeText: writeTextMock,
      },
    });

    render(
      <QRCodeModal
        open={true}
        onOpenChange={mockOnOpenChange}
        value={testUrl}
        title={testTitle}
      />
    );

    const copyButton = screen.getByRole('button', { name: /Copy payment link/i });
    fireEvent.click(copyButton);

    expect(writeTextMock).toHaveBeenCalledWith(testUrl);
    await waitFor(() => {
      expect(mockSuccess).toHaveBeenCalledWith('Payment link copied to clipboard');
    });
  });

  it('calls onOpenChange with false when Close button is clicked', () => {
    render(
      <QRCodeModal
        open={true}
        onOpenChange={mockOnOpenChange}
        value={testUrl}
      />
    );

    const closeButton = screen.getByRole('button', { name: /Close/i });
    fireEvent.click(closeButton);

    expect(mockOnOpenChange).toHaveBeenCalledWith(false);
  });

  it('frames the QR code in a high-contrast white quiet-zone card and shows Open amount when omitted', () => {
    render(
      <QRCodeModal
        open={true}
        onOpenChange={mockOnOpenChange}
        value={testUrl}
        title={testTitle}
      />
    );

    const quietZone = screen.getByTestId('qr-quiet-zone');
    expect(quietZone).toHaveClass('bg-white');
    expect(quietZone).toHaveAttribute('role', 'img');
    expect(screen.getByText('Open amount')).toBeInTheDocument();
    expect(screen.getByText('Copy Link')).toBeInTheDocument();
  });

  it('escapes HTML in title when printing QR signage', () => {
    const writeMock = jest.fn();
    const openSpy = jest.spyOn(window, 'open').mockReturnValue({
      document: {
        open: jest.fn(),
        write: writeMock,
        close: jest.fn(),
      },
    } as unknown as Window);

    render(
      <QRCodeModal
        open={true}
        onOpenChange={mockOnOpenChange}
        value={testUrl}
        title='<script>alert("xss")</script>'
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Print/i }));
    expect(writeMock).toHaveBeenCalled();
    const html = writeMock.mock.calls[0][0] as string;
    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');

    openSpy.mockRestore();
  });
});
