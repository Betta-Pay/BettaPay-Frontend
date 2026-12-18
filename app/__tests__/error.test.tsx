import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import ErrorPage from '../error';
import GlobalError from '../global-error';
import { captureException } from '@/lib/errorReporting';

jest.mock('@/lib/errorReporting', () => ({
  captureException: jest.fn(),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

jest.mock('next/link', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactLib = require('react');
  return {
    __esModule: true,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    default: ({ href, children, ...props }: any) =>
      ReactLib.createElement('a', { href, ...props }, children),
  };
});

describe('Route error boundaries', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('app/error.tsx', () => {
    it('renders branded recovery UI, reports error, and invokes reset on retry', () => {
      const reset = jest.fn();
      const error = Object.assign(new Error('boom'), { digest: 'err-1234' });

      render(<ErrorPage error={error} reset={reset} />);

      expect(screen.getByRole('alert')).toBeInTheDocument();
      expect(screen.getAllByText('BettaPay').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument();
      expect(screen.getByText('Reference: err-1234')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /return to home/i })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: /contact support/i })).toHaveAttribute('href', '/contact');

      expect(captureException).toHaveBeenCalledWith(error, { source: 'boundary' });

      fireEvent.click(screen.getByRole('button', { name: /try again/i }));
      expect(reset).toHaveBeenCalledTimes(1);
    });
  });

  describe('app/global-error.tsx', () => {
    it('renders self-contained html/body recovery markup with digest and support CTA', () => {
      const reset = jest.fn();
      const error = Object.assign(new Error('root boom'), { digest: 'global-99' });

      const html = renderToString(<GlobalError error={error} reset={reset} />);

      expect(html).toContain('<html');
      expect(html).toContain('<body');
      expect(html).toContain('BettaPay');
      expect(html).toContain('Something went wrong');
      expect(html).toContain('Reference: global-99');
      expect(html).toContain('href="/"');
      expect(html).toContain('href="/contact"');
      expect(html).toContain('Try Again');
    });
  });
});
