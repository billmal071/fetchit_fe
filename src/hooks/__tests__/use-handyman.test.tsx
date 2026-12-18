import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { HandymanApplication } from '@/types/handyman';
import { handymanService } from '@/lib/handyman';
import {
  useUpdateProfile,
  useCompleteProfile,
  useApplyToRequest,
  useBrowseRequests,
  useHandymanApplications,
  useWithdrawApplication,
} from '../use-handyman';

jest.mock('@/lib/handyman', () => ({
  handymanService: {
    getApplications: jest.fn(),
    browseRequests: jest.fn(),
    applyToRequest: jest.fn(),
    withdrawApplication: jest.fn(),
    updateProfile: jest.fn(),
    completeProfile: jest.fn(),
  },
}));

const service = handymanService as jest.Mocked<typeof handymanService>;

const rejected = (requestStatus: string): HandymanApplication[] =>
  [
    {
      id: 'app-1',
      serviceRequestId: 'req-1',
      status: 'REJECTED',
      serviceRequest: { id: 'req-1', status: requestStatus },
    },
  ] as unknown as HandymanApplication[];

describe('handyman query wiring', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refetches the browse list when the applications data changes, not on an unchanged poll', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    service.getApplications.mockResolvedValue(rejected('ASSIGNED'));
    service.browseRequests.mockResolvedValue({ data: [] } as never);

    const { result } = renderHook(
      () => ({ apps: useHandymanApplications(), browse: useBrowseRequests({}) }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.browse.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.apps.isSuccess).toBe(true));
    expect(service.browseRequests).toHaveBeenCalledTimes(1);

    // Same payload again (a quiet poll): no extra browse fetch.
    await act(async () => {
      await result.current.apps.refetch();
    });
    expect(service.browseRequests).toHaveBeenCalledTimes(1);

    // The job reopened: the poll now reports a different request status.
    service.getApplications.mockResolvedValue(rejected('OPEN'));
    await act(async () => {
      await result.current.apps.refetch();
    });
    await waitFor(() => expect(service.browseRequests).toHaveBeenCalledTimes(2));
  });

  const setup = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    service.getApplications.mockResolvedValue([]);
    service.browseRequests.mockResolvedValue({ data: [] } as never);
    return renderHook(
      () => ({
        apps: useHandymanApplications(),
        browse: useBrowseRequests({}),
        apply: useApplyToRequest(),
        withdraw: useWithdrawApplication(),
      }),
      { wrapper }
    );
  };

  it('fetches browse once, not twice, after applying', async () => {
    const { result } = setup();
    await waitFor(() => expect(result.current.browse.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.apps.isSuccess).toBe(true));
    expect(service.browseRequests).toHaveBeenCalledTimes(1);

    const app = { ...rejected('OPEN')[0], status: 'PENDING' } as HandymanApplication;
    service.applyToRequest.mockResolvedValue(app);
    service.getApplications.mockResolvedValue([app]);
    await act(async () => {
      await result.current.apply.mutateAsync({ id: 'req-1' });
    });
    await waitFor(() => expect(result.current.apps.data).toEqual([app]));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(service.browseRequests).toHaveBeenCalledTimes(2);
  });

  it('fetches browse once, not twice, after withdrawing', async () => {
    const pending = { ...rejected('OPEN')[0], status: 'PENDING' } as HandymanApplication;
    const { result } = setup();
    service.getApplications.mockResolvedValue([pending]);
    await act(async () => {
      await result.current.apps.refetch();
    });
    await waitFor(() => expect(result.current.browse.isSuccess).toBe(true));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    service.browseRequests.mockClear();

    const withdrawn = { ...pending, status: 'WITHDRAWN' } as HandymanApplication;
    service.withdrawApplication.mockResolvedValue(withdrawn);
    service.getApplications.mockResolvedValue([withdrawn]);
    await act(async () => {
      await result.current.withdraw.mutateAsync('app-1');
    });
    await waitFor(() => expect(result.current.apps.data).toEqual([withdrawn]));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(service.browseRequests).toHaveBeenCalledTimes(1);
  });
});

describe('useUpdateProfile', () => {
  it('invalidates the profile instead of overwriting it with the PATCH response', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const full = { id: 'hp', user: { id: 'u' }, documents: [{ id: 'd' }] };
    client.setQueryData(['handyman', 'profile'], full);
    const spy = jest.spyOn(client, 'invalidateQueries');
    // PATCH returns the bare row, without user/documents.
    service.updateProfile.mockResolvedValue({ id: 'hp' } as never);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'x' });
    });

    expect(client.getQueryData(['handyman', 'profile'])).toEqual(full);
    expect(spy).toHaveBeenCalledWith({ queryKey: ['handyman', 'profile'] });
  });

  it('writes the saved bio into the cache before the refetch lands', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    client.setQueryData(['handyman', 'profile'], {
      id: 'hp', bio: 'old', user: { id: 'u' }, documents: [{ id: 'd' }], categoryIds: ['c1'], categories: [{ id: 'c1' }],
    });
    service.updateProfile.mockResolvedValue({ id: 'hp', bio: 'new', categories: [], categoryIds: [] } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'new' });
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      bio: 'new', user: { id: 'u' }, documents: [{ id: 'd' }], categoryIds: ['c1'],
    });
  });
});

describe('useCompleteProfile', () => {
  it('merges the confirmed status into the cached profile', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    client.setQueryData(['handyman', 'profile'], {
      id: 'hp', verificationStatus: 'UNVERIFIED', user: { id: 'u' }, documents: [{ id: 'd' }],
    });
    jest.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    service.completeProfile.mockResolvedValue({
      id: 'hp', verificationStatus: 'PROFILE_COMPLETE', categories: [], categoryIds: [],
    } as never);
    const { result } = renderHook(() => useCompleteProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'b' } as never);
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      verificationStatus: 'PROFILE_COMPLETE', user: { id: 'u' }, documents: [{ id: 'd' }],
    });
  });
  it('records the confirmed status when no profile was cached (initial GET failed)', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    jest.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    service.completeProfile.mockResolvedValue({ id: 'hp', verificationStatus: 'PROFILE_COMPLETE' } as never);
    const { result } = renderHook(() => useCompleteProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'b' } as never);
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      id: 'hp', verificationStatus: 'PROFILE_COMPLETE',
    });
  });
});
