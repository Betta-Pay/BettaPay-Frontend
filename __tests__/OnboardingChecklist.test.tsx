import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  getDismissed,
  setDismissed,
} from '@/lib/hooks/useOnboardingChecklist';
import { OnboardingChecklist } from '@/components/dashboard/OnboardingChecklist';

const mockUsePayments = jest.fn();
const mockUseSettlements = jest.fn();
const mockUseMerchantProfile = jest.fn();
const mockUseMerchantBankAccount = jest.fn();
const mockUseAuthStore = jest.fn();

jest.mock('@/lib/api/hooks', () => ({
  usePayments: (...args: unknown[]) => mockUsePayments(...args),
  useSettlements: (...args: unknown[]) => mockUseSettlements(...args),
  useMerchantProfile: (...args: unknown[]) => mockUseMerchantProfile(...args),
  useMerchantBankAccount: (...args: unknown[]) => mockUseMerchantBankAccount(...args),
}));

jest.mock('@/lib/store/authStore', () => ({
  useAuthStore: (...args: unknown[]) => mockUseAuthStore(...args),
}));

const defaultMockState = {
  data: [],
  isLoading: false,
  error: null,
  refetch: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUsePayments.mockReturnValue(defaultMockState);
  mockUseSettlements.mockReturnValue(defaultMockState);
  mockUseMerchantProfile.mockReturnValue(defaultMockState);
  mockUseMerchantBankAccount.mockReturnValue(defaultMockState);
  mockUseAuthStore.mockReturnValue({ user: { id: 'u1', kybStatus: 'none' } });
  localStorage.clear();
});

describe('getDismissed / setDismissed', () => {
  it('returns false when no stored value exists', () => {
    expect(getDismissed()).toBe(false);
  });

  it('returns true after setDismissed(true)', () => {
    setDismissed(true);
    expect(getDismissed()).toBe(true);
  });

  it('returns false after setDismissed(false)', () => {
    setDismissed(true);
    setDismissed(false);
    expect(getDismissed()).toBe(false);
  });

  it('returns false after setDismissed(false) when already false', () => {
    setDismissed(false);
    expect(getDismissed()).toBe(false);
  });
});

describe('OnboardingChecklist component', () => {
  it('renders with semantic tokens, accessible progressbar, and collapsible drawer', () => {
    mockUsePayments.mockReturnValue({
      ...defaultMockState,
      data: [{ id: 'p1', amountUsdc: 100 }],
    });

    const { container } = render(<OnboardingChecklist />);

    expect(screen.getByText('Merchant Activation Hub')).toBeInTheDocument();
    const progress = screen.getByRole('progressbar', { name: /onboarding activation progress/i });
    expect(progress).toHaveAttribute('aria-valuemin', '0');
    expect(progress).toHaveAttribute('aria-valuemax', '100');

    // Zero hardcoded Tailwind palette classes
    expect(container.innerHTML).not.toMatch(/\b(bg|text|border|from)-(amber|emerald)-\d+/);

    // Collapsible toggle
    const toggleBtn = screen.getByRole('button', { name: /collapse activation drawer/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggleBtn);
    expect(screen.getByRole('button', { name: /expand activation drawer/i })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});
