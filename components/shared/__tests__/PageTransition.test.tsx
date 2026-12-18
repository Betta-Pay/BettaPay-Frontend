import React from 'react';
import { render, screen } from '@testing-library/react';
import { PageTransition } from '../PageTransition';

const mockUsePathname = jest.fn(() => '/dashboard');
const mockUseReducedMotion = jest.fn(() => false);
const capturedMotionProps: Array<Record<string, unknown>> = [];

jest.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));

jest.mock('framer-motion', () => ({
  useReducedMotion: () => mockUseReducedMotion(),
  motion: {
    div: ({
      children,
      className,
      initial,
      animate,
      transition,
    }: {
      children?: React.ReactNode;
      className?: string;
      initial?: unknown;
      animate?: unknown;
      transition?: unknown;
    }) => {
      capturedMotionProps.push({ initial, animate, transition });
      return (
        <div data-testid="motion-div" className={className}>
          {children}
        </div>
      );
    },
  },
}));

describe('PageTransition', () => {
  beforeEach(() => {
    capturedMotionProps.length = 0;
    mockUsePathname.mockReturnValue('/dashboard');
    mockUseReducedMotion.mockReturnValue(false);
    window.scrollTo = jest.fn();
  });

  it('renders children with motion transforms when reduced motion is inactive', () => {
    const { container } = render(
      <PageTransition routingKey="/dashboard">
        <div>Dashboard Content</div>
      </PageTransition>
    );

    expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
    const shell = container.querySelector('[data-slot="page-transition"]');
    expect(shell).toHaveAttribute('data-reduced-motion', 'false');
    expect(shell).toHaveClass('w-full', 'min-w-0');

    expect(capturedMotionProps[0]).toEqual({
      initial: { opacity: 0, y: 8 },
      animate: { opacity: 1, y: 0 },
      transition: { duration: 0.2, ease: 'easeOut' },
    });
  });

  it('disables motion transforms when prefers-reduced-motion is active', () => {
    mockUseReducedMotion.mockReturnValue(true);

    const { container } = render(
      <PageTransition routingKey="/payments">
        <div>Payments Content</div>
      </PageTransition>
    );

    expect(screen.getByText('Payments Content')).toBeInTheDocument();
    const shell = container.querySelector('[data-slot="page-transition"]');
    expect(shell).toHaveAttribute('data-reduced-motion', 'true');
    expect(shell).toHaveClass('motion-reduce:transform-none', 'motion-reduce:transition-none');

    expect(capturedMotionProps[0]).toEqual({
      initial: false,
      animate: { opacity: 1 },
      transition: { duration: 0 },
    });
  });

  it('restores cached scroll position when returning to a previous route', () => {
    Object.defineProperty(window, 'scrollY', { value: 420, configurable: true });
    const { unmount } = render(
      <PageTransition routingKey="/cached-route">
        <div>Page A</div>
      </PageTransition>
    );

    unmount();

    render(
      <PageTransition routingKey="/cached-route">
        <div>Page A Again</div>
      </PageTransition>
    );

    expect(window.scrollTo).toHaveBeenLastCalledWith({
      top: 420,
      behavior: 'auto',
    });
  });
});
