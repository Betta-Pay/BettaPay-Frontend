import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Toggle } from '@/components/ui/toggle';

describe('Toggle', () => {
  it('exposes switch role, aria-checked, and visible state label', () => {
    const { rerender } = render(<Toggle checked={false} label="Auto-settle" />);

    const toggle = screen.getByRole('switch', { name: 'Auto-settle' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(toggle).toHaveAttribute('data-state', 'unchecked');
    expect(toggle).toHaveClass('border-input', 'focus-visible:ring-2', 'focus-visible:ring-ring');
    expect(screen.getByText('Off')).toBeInTheDocument();

    rerender(<Toggle checked={true} label="Auto-settle" />);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveAttribute('data-state', 'checked');
    expect(toggle).toHaveClass('bg-primary', 'border-primary-hover');
    expect(screen.getByText('On')).toBeInTheDocument();
  });

  it('invokes onCheckedChange and onClick when clicked', async () => {
    const user = userEvent.setup();
    const onCheckedChange = jest.fn();
    const onClick = jest.fn();

    render(
      <Toggle
        checked={false}
        label="Webhook alerts"
        onCheckedChange={onCheckedChange}
        onClick={onClick}
      />
    );

    await user.click(screen.getByRole('switch', { name: 'Webhook alerts' }));

    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('prevents interaction when disabled', async () => {
    const user = userEvent.setup();
    const onCheckedChange = jest.fn();

    render(
      <Toggle
        checked={false}
        label="Disabled switch"
        disabled
        onCheckedChange={onCheckedChange}
      />
    );

    const toggle = screen.getByRole('switch', { name: 'Disabled switch' });
    expect(toggle).toBeDisabled();

    await user.click(toggle);
    expect(onCheckedChange).not.toHaveBeenCalled();
  });
});
