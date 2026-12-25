import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { adminService, adminShopperService } from '@/lib/admin';
import { ApiError, SessionChangedError } from '@/lib/api-client';
import { retryUnlessDenied, useHandymanForReview, usePendingHandymen, useShopperApplications } from '../use-admin';

jest.mock('@/lib/admin', () => ({
  adminService: { getHandymanForReview: jest.fn(), getPendingHandymen: jest.fn() },
  adminShopperService: { list: jest.fn() },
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

  it('does not purge or mask anything when a read is refused because the session changed account', async () => {
    const { client, wrapper } = setup();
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
    client.setQueryData(['admin', 'handyman-review', 'p2'], profile);

    // Status 401, but raised locally by ApiClient: the server denied nothing.
    service.getHandymanForReview.mockRejectedValueOnce(new SessionChangedError('/admin/handymen/p1'));
    await result.current.review.refetch();
    await waitFor(() => expect(result.current.review.isError).toBe(true));

    expect(result.current.review.data).toBeDefined();
    expect(result.current.pending.data).toBeDefined();
    expect(client.getQueryData(['admin', 'handyman-review', 'p2'])).toBeDefined();
    expect(client.getQueryData(['access', 'admin-denied'])).toBe(0);
  });

  it('does not retry a read refused because the session changed account', () => {
    expect(retryUnlessDenied(0, new SessionChangedError('/x'))).toBe(false);
    expect(retryUnlessDenied(0, new ApiError('boom', 503))).toBe(true);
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

  it('keeps placeholder data that was loaded after the denial', async () => {
    const { wrapper } = setup();
    const shoppers = adminShopperService as jest.Mocked<typeof adminShopperService>;
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    shoppers.list.mockResolvedValueOnce({ data: ['before'] } as never);
    const { result, rerender } = renderHook(
      ({ page }: { page: number }) => ({
        review: useHandymanForReview('p1'),
        list: useShopperApplications({ page } as never),
      }),
      { wrapper, initialProps: { page: 1 } }
    );
    await waitFor(() => expect(result.current.list.data).toBeDefined());

    service.getHandymanForReview.mockRejectedValueOnce(new ApiError('denied', 403, 'Forbidden'));
    await result.current.review.refetch();
    await waitFor(() => expect(result.current.list.data).toBeUndefined());

    shoppers.list.mockResolvedValueOnce({ data: ['after-1'] } as never);
    rerender({ page: 5 });
    // still the pre-denial page as placeholder: must stay hidden
    expect(result.current.list.data).toBeUndefined();
    await waitFor(() => expect(result.current.list.data).toEqual({ data: ['after-1'] }));

    let release!: (v: unknown) => void;
    shoppers.list.mockReturnValueOnce(new Promise((r) => (release = r)) as never);
    rerender({ page: 6 });
    await waitFor(() => expect(result.current.list.isPlaceholderData).toBe(true));
    expect(result.current.list.data).toEqual({ data: ['after-1'] });
    release({ data: ['after-2'] });
  });

  it('a data-less error does not make a later valid placeholder look pre-denial', async () => {
    const { wrapper } = setup();
    const shoppers = adminShopperService as jest.Mocked<typeof adminShopperService>;
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    shoppers.list.mockResolvedValueOnce({ data: ['before'] } as never);
    const { result, rerender } = renderHook(
      ({ page }: { page: number }) => ({
        review: useHandymanForReview('p1'),
        list: useShopperApplications({ page } as never),
      }),
      { wrapper, initialProps: { page: 1 } }
    );
    await waitFor(() => expect(result.current.list.data).toBeDefined());

    service.getHandymanForReview.mockRejectedValueOnce(new ApiError('denied', 403, 'Forbidden'));
    await result.current.review.refetch();
    await waitFor(() => expect(result.current.list.data).toBeUndefined());

    // A page loaded after the denial is legitimate data.
    shoppers.list.mockResolvedValueOnce({ data: ['after'] } as never);
    rerender({ page: 5 });
    await waitFor(() => expect(result.current.list.data).toEqual({ data: ['after'] }));

    // A filter that fails without data must not reset what the hook knows.
    shoppers.list.mockRejectedValueOnce(new ApiError('down', 503, 'Unavailable'));
    rerender({ page: 7 });
    await waitFor(() => expect(result.current.list.isError).toBe(true));
    expect(result.current.list.data).toBeUndefined();

    // The placeholder is the post-denial page, so it must be shown.
    let release!: (v: unknown) => void;
    shoppers.list.mockReturnValueOnce(new Promise((r) => (release = r)) as never);
    rerender({ page: 6 });
    await waitFor(() => expect(result.current.list.isPlaceholderData).toBe(true));
    expect(result.current.list.data).toEqual({ data: ['after'] });
    release({ data: ['after-6'] });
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
