import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CodeExample } from '../CodeExample';
import { codeSnippets } from '../codeSnippets';

jest.mock('../SyntaxHighlighter', () => ({
  SyntaxHighlighter: ({ code }: { code: string }) => <pre data-testid="code">{code}</pre>,
}));

describe('CodeExample', () => {
  it('switches language with the same keyboard tabs as the docs', async () => {
    const user = userEvent.setup();
    render(<CodeExample />);

    const js = screen.getByRole('tab', { name: 'JavaScript' });
    expect(js).toHaveAttribute('aria-selected', 'true');

    await user.click(js);
    await user.keyboard('{ArrowRight}');

    const python = screen.getByRole('tab', { name: 'Python' });
    expect(python).toHaveFocus();
    expect(python).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Python');
    expect(screen.getByTestId('code').textContent).toBe(
      codeSnippets['create-payment-link'].python,
    );
  });

  it('copies exactly the displayed snippet and reports the result', async () => {
    const user = userEvent.setup();
    const writeText = jest.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const onCopyResult = jest.fn();
    render(<CodeExample onCopyResult={onCopyResult} />);

    await user.click(screen.getByRole('button', { name: 'List Transactions' }));
    await user.click(screen.getByRole('button', { name: 'Copy JavaScript example' }));

    expect(writeText).toHaveBeenCalledWith(codeSnippets['list-transactions'].javascript);
    await waitFor(() => expect(onCopyResult).toHaveBeenCalledWith(true));
  });
});
