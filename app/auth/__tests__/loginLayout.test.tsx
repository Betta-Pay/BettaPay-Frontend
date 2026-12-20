/* eslint-disable react/display-name */

import React from 'react';
import { render, screen } from '@testing-library/react';
import LoginPage from '../login/page';

let mockResolvedTheme: string | undefined = 'light';

jest.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: mockResolvedTheme }),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), refresh: jest.fn() }),
  usePathname: () => '/auth/login',
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('next/link', () => {
  return ({ children, href, className }: React.PropsWithChildren<{ href?: string; className?: string }>) => (
    <a href={href} className={className} data-next-link="true">
      {children}
    </a>
  );
});

jest.mock('next/dynamic', () => () => () => null);

jest.mock('@/lib/i18n/useAppTranslation', () => ({
  useAppTranslation: () => ({
    t: (key: string) => key,
    i18n: { isInitialized: true, language: 'en', changeLanguage: jest.fn() },
    ready: true,
  }),
}));

jest.mock('@/lib/hooks/useLogin', () => ({
  useLogin: () => ({
    isWalletLoading: false,
    walletModalOpen: false,
    setWalletModalOpen: jest.fn(),
    onGoogleSuccess: jest.fn(),
    onWalletConnected: jest.fn(),
    error: jest.fn(),
  }),
}));

jest.mock('@/components/auth/EmailLoginForm', () => ({
  EmailLoginForm: () => <div data-testid="mock-email-form" />,
}));

jest.mock('@/components/auth/MagicLinkForm', () => ({
  MagicLinkForm: () => <div data-testid="mock-magic-link-form" />,
}));

jest.mock('lucide-react', () => {
  const stub = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <svg data-testid="mock-icon" {...props}>
      {children}
    </svg>
  );
  return new Proxy(
    {},
    {
      get: (_target, prop: string) =>
        typeof prop === 'string' && prop !== 'default' ? stub : undefined,
    }
  );
});

jest.mock('@react-oauth/google', () => ({
  GoogleLogin: ({ theme, width }: { theme?: string; width?: string }) => (
    <button data-testid="mock-google-login" data-theme={theme} data-width={width ?? 'auto'}>
      Continue with Google
    </button>
  ),
}));

const ORIGINAL_ENV = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

beforeEach(() => {
  mockResolvedTheme = 'light';
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = 'mock-client-id';
  jest.clearAllMocks();
});

afterAll(() => {
  if (ORIGINAL_ENV === undefined) {
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  } else {
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = ORIGINAL_ENV;
  }
});

describe('LoginPage layout, Google OAuth, Freighter CTA, and benefits strip', () => {
  it('groups primary, divider, alternate auth actions, and benefits strip with clear hierarchy', () => {
    render(<LoginPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('font-heading');
    expect(screen.getByTestId('primary-auth-actions')).toBeInTheDocument();
    expect(screen.getByRole('separator', { name: 'login.or' })).toBeInTheDocument();
    expect(screen.getByTestId('alternate-auth-actions')).toBeInTheDocument();

    const benefitsSection = screen.getByRole('region', { name: 'Platform benefits' });
    expect(benefitsSection).toBeInTheDocument();
    expect(benefitsSection.querySelectorAll('li')).toHaveLength(3);
  });

  it('renders Google Sign-In without overflow clipping and adapts theme to dark mode', () => {
    mockResolvedTheme = 'dark';
    render(<LoginPage />);

    const container = screen.getByTestId('google-login-container');
    expect(container).toHaveClass('w-full', 'justify-center');
    expect(container).not.toHaveClass('overflow-hidden', 'border');

    const googleBtn = screen.getByTestId('mock-google-login');
    expect(googleBtn).toHaveAttribute('data-theme', 'filled_black');
  });

  it('renders full-width Google OAuth fallback and outline Freighter CTA when client ID is missing', () => {
    delete process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    render(<LoginPage />);

    const fallbackTrigger = screen.getByTestId('network-tooltip-trigger');
    expect(fallbackTrigger).toHaveClass('w-full');

    const fallbackBtn = screen.getByRole('button', { name: /Continue with Google/i });
    expect(fallbackBtn).toBeDisabled();
    expect(fallbackBtn).toHaveClass('w-full');

    const freighterBtn = screen.getByRole('button', { name: /login\.connectWallet/i });
    expect(freighterBtn).toHaveAttribute('variant', 'outline');
    expect(freighterBtn).toHaveClass('w-full');
  });
});
