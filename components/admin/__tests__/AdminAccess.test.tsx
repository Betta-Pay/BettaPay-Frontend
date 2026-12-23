import { act, fireEvent, render, screen } from '@testing-library/react';
import { AdminAccess, AdminState } from '../AdminAccess';
import { useAuthStore } from '@/lib/store/authStore';
import { useOfflineStore } from '@/lib/store/offlineStore';

const setAuth = (state: object) => act(() => useAuthStore.setState(state));
const setOnline = (isOnline: boolean) => act(() => useOfflineStore.setState({ isOnline, isApiReachable: true }));

describe('AdminAccess', () => {
  it('shows a loading card until the session hydrates', () => {
    setAuth({ _hasHydrated: false });
    render(<AdminAccess>secret</AdminAccess>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading session…');
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
  });

  it('blocks other roles and lets administrators through', () => {
    setAuth({ _hasHydrated: true, isAuthenticated: true, role: 'merchant' });
    render(<AdminAccess>secret</AdminAccess>);
    expect(screen.getByRole('alert')).toHaveTextContent('Administrator access required.');
    expect(screen.queryByText('secret')).not.toBeInTheDocument();

    setAuth({ role: 'admin' });
    expect(screen.getByText('secret')).toBeInTheDocument();
  });
});

describe('AdminState', () => {
  const retry = jest.fn();
  const base = { loading: false, error: null, empty: false, retry };
  beforeEach(() => setOnline(true));

  it('renders nothing once there is data', () => {
    const { container } = render(<AdminState {...base} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the loading card or the given fallback', () => {
    const { rerender } = render(<AdminState {...base} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    rerender(<AdminState {...base} loading loadingFallback={<p>skeleton</p>} />);
    expect(screen.getByText('skeleton')).toBeInTheDocument();
  });

  it('shows the error and retries', () => {
    render(<AdminState {...base} error={new Error('Backend down')} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Backend down');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('distinguishes empty from offline', () => {
    render(<AdminState {...base} empty />);
    expect(screen.getByRole('status')).toHaveTextContent('No records match these filters.');
    setOnline(false);
    expect(screen.getByRole('status')).toHaveTextContent('You’re offline.');
  });
});
