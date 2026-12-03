import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { featureFlagService } from '@/lib/feature-flags';
import { useFeatureEnabled, useFeatureFlags } from '../use-feature-flags';

jest.mock('@/lib/feature-flags', () => ({
  ...jest.requireActual('@/lib/feature-flags'),
  featureFlagService: { get: jest.fn() },
}));
const service = featureFlagService as jest.Mocked<typeof featureFlagService>;

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useFeatureFlags / useFeatureEnabled', () => {
  beforeEach(() => jest.clearAllMocks());

  it('is enabled (fail-open) while the flags load', async () => {
    service.get.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useFeatureEnabled('shopper_orders'), { wrapper });
    expect(result.current).toBe(true);
  });

  it('is enabled when loading the flags fails', async () => {
    service.get.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useFeatureEnabled('shopper_orders'), { wrapper });
    await waitFor(() => expect(service.get).toHaveBeenCalled());
    expect(result.current).toBe(true);
  });

  it('is disabled only when the server says false for that key', async () => {
    service.get.mockResolvedValue({
      shopper_marketplace: true,
      shopper_orders: false,
      handyman_application_flows: true,
    });
    const orders = renderHook(() => useFeatureEnabled('shopper_orders'), { wrapper });
    await waitFor(() => expect(orders.result.current).toBe(false));
    const market = renderHook(() => useFeatureEnabled('shopper_marketplace'), { wrapper });
    await waitFor(() => expect(service.get).toHaveBeenCalled());
    expect(market.result.current).toBe(true);
  });

  it('treats a key missing from the response as enabled', async () => {
    service.get.mockResolvedValue({} as never);
    const { result } = renderHook(
      () => ({ f: useFeatureFlags(), e: useFeatureEnabled('shopper_orders') }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.f.isSuccess).toBe(true));
    expect(result.current.e).toBe(true);
  });

  it('fails open again when a refetch fails after an explicit "off" was cached', async () => {
    service.get.mockResolvedValueOnce({
      shopper_marketplace: true,
      shopper_orders: false,
      handyman_application_flows: true,
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const clientWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({ f: useFeatureFlags(), e: useFeatureEnabled('shopper_orders') }),
      { wrapper: clientWrapper }
    );
    await waitFor(() => expect(result.current.e).toBe(false));

    // The server may have turned it on meanwhile; the refetch fails, and the cached "off" must not
    // keep hiding the feature (TanStack keeps the last data alongside the error).
    service.get.mockRejectedValue(new Error('boom'));
    await act(async () => {
      await client.invalidateQueries();
    });
    await waitFor(() => expect(result.current.f.isError).toBe(true));
    expect(result.current.f.data?.shopper_orders).toBe(false); // the stale data is still there
    expect(result.current.e).toBe(true);
  });
});
