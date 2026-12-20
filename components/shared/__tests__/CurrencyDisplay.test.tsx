import { render, screen } from '@testing-library/react';

import { CurrencyDisplay } from '../CurrencyDisplay';
import { formatCurrency } from '@/lib/utils/format';

describe('CurrencyDisplay', () => {
  afterEach(() => {
    document.documentElement.lang = '';
  });

  it('renders a USDC amount with decimals by default', () => {
    render(<CurrencyDisplay amount={1250} />);

    expect(screen.getByText('USDC 1,250.00')).toBeInTheDocument();
  });

  it('strips decimals when showDecimals is false for non-NGN currencies', () => {
    render(<CurrencyDisplay amount={1250} showDecimals={false} />);

    expect(screen.getByText('USDC 1,250')).toBeInTheDocument();
  });

  it('renders NGN values without forcing decimals', () => {
    render(<CurrencyDisplay amount={1250} currency="NGN" />);

    expect(screen.getByText('₦1,250')).toBeInTheDocument();
  });

  it('renders a custom currency label when provided', () => {
    render(<CurrencyDisplay amount={99.5} currency="USDT" />);

    expect(screen.getByText('USDC 99.50')).toBeInTheDocument();
  });

  it('supports custom classNames', () => {
    render(<CurrencyDisplay amount={42} className="custom-display" />);

    expect(screen.getByText('USDC 42.00')).toHaveClass('custom-display');
  });

  it('matches formatCurrency for the same amount across currencies', () => {
    const amount = 1234.56;
    const { rerender } = render(<CurrencyDisplay amount={amount} currency="USDC" />);
    expect(screen.getByText(formatCurrency(amount, 'USDC'))).toBeInTheDocument();

    rerender(<CurrencyDisplay amount={amount} currency="NGN" />);
    expect(screen.getByText(formatCurrency(amount, 'NGN'))).toBeInTheDocument();
  });

  it('follows the active document locale', () => {
    document.documentElement.lang = 'fr';
    const expected = formatCurrency(1234.56, 'USDC', 'fr');
    const { container } = render(<CurrencyDisplay amount={1234.56} />);
    expect(container.querySelector('span')?.textContent).toBe(expected);
  });

  it('renders zero via the shared formatter', () => {
    render(<CurrencyDisplay amount={0} />);
    expect(screen.getByText(formatCurrency(0, 'USDC'))).toBeInTheDocument();
  });

  it('enforces tabular-nums and nowrap alignment on currency values', () => {
    const { rerender } = render(<CurrencyDisplay amount={1250} />);
    const formatted = screen.getByText('USDC 1,250.00');
    expect(formatted).toHaveClass('tabular-nums');
    expect(formatted).toHaveClass('whitespace-nowrap');

    rerender(<CurrencyDisplay amount={null} />);
    const missing = screen.getByLabelText('No amount');
    expect(missing).toHaveClass('tabular-nums');
  });
});
