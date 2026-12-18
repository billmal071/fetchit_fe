import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { adminService } from '@/lib/admin';
import { ApiError } from '@/lib/api-client';
import { retryUnlessDenied, useHandymanForReview, usePendingHandymen } from '../use-admin';

jest.mock('@/lib/admin', () => ({
  adminService: { getHandymanForReview: jest.fn(), getPendingHandymen: jest.fn() },
  adminShopperService: {},
}));
jest.mock('@/lib/admin-shopping-config', () => ({ adminShoppingConfigService: {} }));

const service = adminService as jest.Mocked<typeof adminService>;
const profile = { id: 'p1', user: { email: 'a@b.c' }, documents: [{ fileUrl: 'https://x/y' }] };

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

describe('useHandymanForReview denial handling', () => {
  beforeEach(() => jest.clearAllMocks());

  it.each([401, 403])('hides loaded data and purges the admin cache on %i', async (statusCode) => {
    const { client, wrapper } = setup();
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    const { result } = renderHook(() => useHandymanForReview('p1'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    client.setQueryData(['admin', 'handyman-review', 'p2'], profile);

    service.getHandymanForReview.mockRejectedValueOnce(new ApiError('denied', statusCode, 'Forbidden'));
    await result.current.refetch();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(client.getQueryData(['admin', 'handyman-review', 'p1'])).toBeUndefined()
    );
    expect(client.getQueryData(['admin', 'handyman-review', 'p2'])).toBeUndefined();
  });

  it('masks a populated pending list mounted beside a denied review', async () => {
    const { wrapper } = setup();
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    service.getPendingHandymen.mockResolvedValueOnce({ data: [profile] } as never);
    const { result } = renderHook(
      () => ({ review: useHandymanForReview('p1'), pending: usePendingHandymen() }),
      { wrapper }
    );
    await waitFor(() => {
      expect(result.current.review.data).toBeDefined();
      expect(result.current.pending.data).toBeDefined();
    });

    service.getHandymanForReview.mockRejectedValueOnce(new ApiError('denied', 403, 'Forbidden'));
    await result.current.review.refetch();
    await waitFor(() => expect(result.current.pending.data).toBeUndefined());
    expect(result.current.review.data).toBeUndefined();
  });

  it('does not retry a denial but retries other failures', () => {
    expect(retryUnlessDenied(0, new ApiError('x', 401, 'U'))).toBe(false);
    expect(retryUnlessDenied(0, new ApiError('x', 403, 'F'))).toBe(false);
    expect(retryUnlessDenied(0, new ApiError('x', 503, 'S'))).toBe(true);
    expect(retryUnlessDenied(3, new ApiError('x', 503, 'S'))).toBe(false);
  });

  it('keeps data through a transient 503', async () => {
    const { client, wrapper } = setup();
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    const { result } = renderHook(() => useHandymanForReview('p1'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    service.getHandymanForReview.mockRejectedValueOnce(new ApiError('down', 503, 'Unavailable'));
    await result.current.refetch();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeDefined();
    expect(client.getQueryData(['admin', 'handyman-review', 'p1'])).toBeDefined();
  });
});
