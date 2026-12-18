import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { adminService } from '@/lib/admin';
import { useHandymanForReview } from '../use-admin';

jest.mock('@/lib/admin', () => ({
  adminService: { getHandymanForReview: jest.fn() },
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

    service.getHandymanForReview.mockRejectedValueOnce({ statusCode, message: 'denied' });
    await result.current.refetch();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(client.getQueryData(['admin', 'handyman-review', 'p1'])).toBeUndefined()
    );
  });

  it('keeps data through a transient 503', async () => {
    const { client, wrapper } = setup();
    service.getHandymanForReview.mockResolvedValueOnce(profile as never);
    const { result } = renderHook(() => useHandymanForReview('p1'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    service.getHandymanForReview.mockRejectedValueOnce({ statusCode: 503, message: 'down' });
    await result.current.refetch();
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeDefined();
    expect(client.getQueryData(['admin', 'handyman-review', 'p1'])).toBeDefined();
  });
});
