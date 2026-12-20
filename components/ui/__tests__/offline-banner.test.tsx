import { render, screen, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OfflineBanner } from '@/components/ui/offline-banner';
import { useOfflineStore } from '@/lib/store/offlineStore';

// Control the browser-detected connectivity that feeds the store.
let mockOnline = false;
jest.mock('@/lib/hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => mockOnline,
}));

function renderBanner() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  jest.spyOn(client, 'refetchQueries').mockResolvedValue(undefined);
  const utils = render(
    <QueryClientProvider client={client}>
      <OfflineBanner />
    </QueryClientProvider>
  );
  return { client, ...utils };
}

const bannerText = () => screen.queryByText(/you are offline/i);

beforeEach(() => {
  mockOnline = false;
  act(() => {
    useOfflineStore.setState({
      isOnline: true,
      isApiReachable: true,
      dismissed: false,
    });
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('OfflineBanner', () => {
  it('uses sticky positioning instead of fixed overlay to avoid overlapping headers', () => {
    renderBanner();
    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('sticky');
    expect(alert.className).toContain('top-0');
    expect(alert.className).not.toContain('fixed');
  });

  it('reflects useOfflineStore connectivity state', () => {
    renderBanner();
    // Store transitioned to offline on mount -> banner visible.
    expect(bannerText()).toBeInTheDocument();

    act(() => {
      useOfflineStore.getState().setIsOnline(true);
    });
    // Back online per the store -> banner hidden and reconnected notice shown.
    expect(bannerText()).not.toBeInTheDocument();
    expect(screen.getByText(/connection restored/i)).toBeInTheDocument();
  });

  it('shows API unreachable message when online but API is unreachable', () => {
    mockOnline = true;
    renderBanner();

    act(() => {
      useOfflineStore.getState().setIsApiReachable(false);
    });

    expect(screen.getByText(/api server is unreachable/i)).toBeInTheDocument();
  });

  it('auto-dismisses the Connection restored notice after 3 seconds', () => {
    jest.useFakeTimers();
    renderBanner();
    expect(bannerText()).toBeInTheDocument();

    act(() => {
      useOfflineStore.getState().setIsOnline(true);
    });
    expect(screen.getByText(/connection restored/i)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(2999);
    });
    expect(screen.getByText(/connection restored/i)).toBeInTheDocument();

    act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(screen.queryByText(/connection restored/i)).not.toBeInTheDocument();
  });

  it('allows manually dismissing the Connection restored notice', () => {
    renderBanner();
    act(() => {
      useOfflineStore.getState().setIsOnline(true);
    });

    expect(screen.getByText(/connection restored/i)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: /dismiss connection restored notification/i })
    );
    expect(screen.queryByText(/connection restored/i)).not.toBeInTheDocument();
  });

  it('is dismissible and reappears on the next offline transition', () => {
    renderBanner();
    expect(bannerText()).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /dismiss offline notification/i })
    );
    expect(bannerText()).not.toBeInTheDocument();

    // Reconnect, then drop offline again: dismissal must reset so the banner
    // comes back instead of staying hidden forever.
    act(() => {
      useOfflineStore.getState().setIsOnline(true);
    });
    act(() => {
      useOfflineStore.getState().setIsOnline(false);
    });
    expect(bannerText()).toBeInTheDocument();
  });

  it('re-fetches failed data when Retry is clicked', () => {
    const { client } = renderBanner();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(client.refetchQueries).toHaveBeenCalled();
  });
});
