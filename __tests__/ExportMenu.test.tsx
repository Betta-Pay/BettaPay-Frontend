/**
 * __tests__/ExportMenu.test.tsx
 *
 * Unit tests for the shared `ExportMenu` dropdown component:
 *  - keyboard navigation and accessible menu item labels for CSV, PDF, and JSON
 *  - exports exactly the rows passed (the filtered dataset)
 *  - escapes commas / quotes / newlines per RFC 4180 and emits a UTF-8 BOM
 *  - keeps numeric cells raw for spreadsheet friendliness
 *  - exports valid JSON and PDF files with bettapay_<filename>_<date>.<ext>
 *  - shows disabled reason tooltips for disabled triggers, empty rows, and per-format locks
 *  - shows a "Preparing…" loading indicator during export generation
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ExportMenu, serializeCell } from '@/components/shared/ExportMenu';
import { useNotify } from '@/lib/hooks/useNotify';

// ── useNotify ────────────────────────────────────────────────────────────────
jest.mock('@/lib/hooks/useNotify', () => ({
  useNotify: jest.fn(),
}));
const mockUseNotify = useNotify as jest.Mock;

// ── jsPDF + jspdf-autotable ──────────────────────────────────────────────────
const mockPdfText = jest.fn();
const mockPdfOutput = jest.fn(() => new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
const mockAutoTable = jest.fn();

jest.mock('jspdf', () => ({
  jsPDF: jest.fn().mockImplementation(() => ({
    setFont: jest.fn(),
    setFontSize: jest.fn(),
    setTextColor: jest.fn(),
    text: mockPdfText,
    output: mockPdfOutput,
  })),
}));

jest.mock('jspdf-autotable', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockAutoTable(...args),
}));

// ── Browser download plumbing ────────────────────────────────────────────────
let lastBlob: Blob | null = null;
let lastAnchor: HTMLAnchorElement | null = null;
const createObjectURL = jest.fn((blob: Blob) => {
  lastBlob = blob;
  return 'blob:mock';
});
const revokeObjectURL = jest.fn();
const anchorClick = jest.fn(function (this: HTMLAnchorElement) {
  lastAnchor = this;
});

beforeAll(() => {
  Object.defineProperty(URL, 'createObjectURL', { writable: true, value: createObjectURL });
  Object.defineProperty(URL, 'revokeObjectURL', { writable: true, value: revokeObjectURL });
  HTMLAnchorElement.prototype.click = anchorClick;
});

function makeNotify() {
  return {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
    silent: jest.fn(),
  };
}

let notify: ReturnType<typeof makeNotify>;

beforeEach(() => {
  jest.clearAllMocks();
  lastBlob = null;
  lastAnchor = null;
  notify = makeNotify();
  mockUseNotify.mockReturnValue(notify);
});

async function readBlobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(new TextDecoder('utf-8', { ignoreBOM: true }).decode(reader.result as ArrayBuffer));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

describe('ExportMenu', () => {
  it('opens the dropdown via keyboard and exposes accessible CSV/PDF/JSON items', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date', 'Payer', 'Status']}
        rows={[['2026-08-01', 'GAAA1111', 'completed']]}
      />,
    );

    const trigger = screen.getByRole('button', { name: /^export$/i });
    trigger.focus();
    await user.keyboard('{Enter}');

    const csvItem = await screen.findByRole('menuitem', { name: /export as csv/i });
    const pdfItem = screen.getByRole('menuitem', { name: /export as pdf/i });
    const jsonItem = screen.getByRole('menuitem', { name: /export as json/i });

    expect(csvItem).toBeInTheDocument();
    expect(pdfItem).toBeInTheDocument();
    expect(jsonItem).toBeInTheDocument();

    await user.keyboard('{ArrowDown}');
    expect(document.activeElement).toHaveAttribute('role', 'menuitem');
  });

  it('exports exactly the rows passed (the filtered dataset) as CSV', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date', 'Payer', 'Status']}
        rows={[
          ['2026-08-01', 'GAAA1111', 'completed'],
          ['2026-08-02', 'GBBB2222', 'pending'],
        ]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    await user.click(await screen.findByRole('menuitem', { name: /export as csv/i }));

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Exported 2 rows'));

    const text = await readBlobText(lastBlob as Blob);
    expect(text).toContain('"Date","Payer","Status"');
    expect(text).toContain('"2026-08-01","GAAA1111","completed"');
    expect(text).toContain('"2026-08-02","GBBB2222","pending"');
    expect(text.split('\n')).toHaveLength(3);
  });

  it('escapes commas, quotes and newlines, keeps numbers raw, and emits a UTF-8 BOM', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="payments"
        headers={['Label', 'Note', 'Amount', 'Empty']}
        rows={[[
          'Consulting, Q3',
          'she said "hi"',
          'line one\nline two',
          null,
        ]]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    await user.click(await screen.findByRole('menuitem', { name: /export as csv/i }));
    await waitFor(() => expect(notify.success).toHaveBeenCalled());

    const text = await readBlobText(lastBlob as Blob);
    expect(text.startsWith('\ufeff')).toBe(true);
    expect(text).toContain('"Consulting, Q3"');
    expect(text).toContain('"she said ""hi"""');
    expect(text).toContain('"line one\nline two"');
    expect(text).toContain('""');
  });

  it('keeps numeric cells raw in CSV so spreadsheets treat them as numbers', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="settlements"
        headers={['AmountUSDC', 'Active']}
        rows={[[1500.5, true]]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    await user.click(await screen.findByRole('menuitem', { name: /export as csv/i }));
    await waitFor(() => expect(notify.success).toHaveBeenCalled());

    const text = await readBlobText(lastBlob as Blob);
    expect(text).toContain('1500.5,true');
  });

  it('exports structured JSON with bettapay_<filename>_<date>.json', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date', 'Amount']}
        rows={[['2026-08-01', 150]]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    await user.click(await screen.findByRole('menuitem', { name: /export as json/i }));

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Exported 1 rows as JSON'));
    expect(lastAnchor?.download).toMatch(/^bettapay_transactions_\d{4}-\d{2}-\d{2}\.json$/);

    const text = await readBlobText(lastBlob as Blob);
    expect(JSON.parse(text)).toEqual([{ Date: '2026-08-01', Amount: 150 }]);
  });

  it('exports a PDF table document with bettapay_<filename>_<date>.pdf', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date', 'Status']}
        rows={[['2026-08-01', 'completed']]}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    await user.click(await screen.findByRole('menuitem', { name: /export as pdf/i }));

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Exported 1 rows as PDF'));
    expect(mockAutoTable).toHaveBeenCalled();
    expect(lastAnchor?.download).toMatch(/^bettapay_transactions_\d{4}-\d{2}-\d{2}\.pdf$/);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });

  it('disables format items with an accessible reason when there is nothing to export', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date']}
        rows={[]}
        emptyReason="No matching transactions"
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));

    const csvItem = await screen.findByRole('menuitem', {
      name: /export as csv \(no matching transactions\)/i,
    });
    expect(csvItem).toHaveAttribute('aria-disabled', 'true');
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('shows a disabled reason tooltip when the trigger is disabled', async () => {
    const user = userEvent.setup();
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date']}
        rows={[['2026-08-01']]}
        disabled
        disabledReason="Export unavailable while offline."
      />,
    );

    const button = screen.getByRole('button', { name: /^export$/i });
    expect(button).toBeDisabled();

    const wrapper = screen.getByTestId('export-disabled-trigger');
    await user.hover(wrapper);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Export unavailable while offline.',
    );
  });

  it('shows a "Preparing…" state for large exports and completes without blocking', async () => {
    const user = userEvent.setup();
    const rows = Array.from({ length: 1200 }, (_, i) => [`row-${i}`, i]);
    render(
      <ExportMenu
        filename="big"
        headers={['Name', 'Index']}
        rows={rows}
        largeExportThreshold={1000}
        chunkSize={50}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^export$/i }));
    const csvItem = await screen.findByRole('menuitem', { name: /export as csv/i });
    fireEvent.click(csvItem);

    await waitFor(() => expect(screen.getByText('Preparing…')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /preparing csv export/i })).toBeDisabled();

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Exported 1200 rows'));

    const text = await readBlobText(lastBlob as Blob);
    expect(text.split('\n')).toHaveLength(1201);
    expect(text).toContain('"row-0",0');
    expect(text).toContain('"row-1199",1199');

    await waitFor(() => expect(screen.queryByText('Preparing…')).not.toBeInTheDocument());
  });
  it('does not trigger an export while disabled', async () => {
    render(
      <ExportMenu
        filename="transactions"
        headers={['Date']}
        rows={[['2026-08-01']]}
        disabled
      />,
    );

    const button = screen.getByRole('button', { name: /^export$/i });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  describe('formula injection neutralization', () => {
    it.each([
      ['=CMD|\'/C calc\'!A0', '"\'=CMD|\'/C calc\'!A0"'],
      ['+12345', '"\'+12345"'],
      ['-999', '"\'-999"'],
      ['@SUM(A1:B2)', '"\'@SUM(A1:B2)"'],
      ['\tindented', '"\'\tindented"'],
      [' =1+1', '"\' =1+1"'],
      ['\rcarriage', '"\'\rcarriage"'],
    ])('escapes formula prefix %s to %s in serializeCell', (input, expected) => {
      expect(serializeCell(input)).toBe(expected);
    });

    it('neutralizes formula injection characters inside rendered CSV output', async () => {
      const user = userEvent.setup();
      render(
        <ExportMenu
          filename="injections"
          headers={['Formula', 'LegitNumber', 'Tabbed', 'Carriage']}
          rows={[[
            '=CMD|\'/C calc\'!A0',
            123.45,
            '\tleading-tab',
            '\rleading-cr',
          ]]}
        />,
      );

      await user.click(screen.getByRole('button', { name: /^export$/i }));
      await user.click(await screen.findByRole('menuitem', { name: /export as csv/i }));
      await waitFor(() => expect(notify.success).toHaveBeenCalled());

      const text = await readBlobText(lastBlob as Blob);
      expect(text).toContain('"\'=CMD|\'/C calc\'!A0"');
      expect(text).toContain('123.45');
      expect(text).toContain('"\'\tleading-tab"');
      expect(text).toContain('"\'\rleading-cr"');
    });
  });

  it('displays an error toast and clears preparing state when export fails', async () => {
    const user = userEvent.setup();
    createObjectURL.mockImplementationOnce(() => {
      throw new Error('Blob creation failure');
    });

    render(
      <ExportMenu
        filename="transactions"
        headers={['Date']}
        rows={[['2026-08-01']]}
      />,
    );

    const button = screen.getByRole('button', { name: /^export$/i });
    await user.click(button);
    await user.click(await screen.findByRole('menuitem', { name: /export as csv/i }));

    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('Failed to export CSV'));
    expect(screen.queryByText('Preparing…')).not.toBeInTheDocument();
    expect(button).not.toBeDisabled();
  });
});
