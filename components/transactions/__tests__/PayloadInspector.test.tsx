import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { PayloadInspector } from '../PayloadInspector';
import { stringifySorobanValue } from '../SorobanInvocationSection';

jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: () => ({ success: jest.fn(), error: jest.fn(), info: jest.fn() }),
}));

describe('PayloadInspector (issue #1278)', () => {
  it('starts collapsed, then switches and copies the active format', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(
      <PayloadInspector
        label="Invocation source"
        views={[
          { format: 'JSON', content: '{"a":1}' },
          { format: 'XDR', content: 'AAAA', wrap: true },
        ]}
      />,
    );

    const toggle = screen.getByRole('button', { name: /invocation source/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('{"a":1}')).not.toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('{"a":1}')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'XDR' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /copy invocation source xdr/i }));
    });
    expect(writeText).toHaveBeenCalledWith('AAAA');
  });

  it('serialises nested bigints and byte arrays', () => {
    expect(
      stringifySorobanValue({ amount: BigInt(1000), raw: [new Uint8Array([1, 255])], buf: Buffer.from([2]) }),
    ).toBe('{"amount":"1000","raw":["01ff"],"buf":"02"}');
    expect(stringifySorobanValue(BigInt(5))).toBe('"5"');
  });
});
