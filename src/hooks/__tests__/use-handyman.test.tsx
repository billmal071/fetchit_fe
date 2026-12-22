import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { HandymanApplication } from '@/types/handyman';
import { handymanService } from '@/lib/handyman';
import {
  useCompleteProfile,
  useHandymanProfile,
  useUpdateProfile,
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
    getProfile: jest.fn(),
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

const KEY = ['handyman', 'profile'];
const profileSetup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

describe('profile mutations', () => {
  beforeEach(() => jest.resetAllMocks());

  it('refetches the profile instead of caching the partial PATCH response', async () => {
    const { client, wrapper } = profileSetup();
    const full = { id: 'hp', hourlyRate: '100', user: { id: 'u' }, documents: [{ id: 'd' }] };
    service.getProfile.mockResolvedValue(full as never);
    // PATCH returns the bare row, without user/documents.
    service.updateProfile.mockResolvedValue({ id: 'hp', hourlyRate: '250' } as never);

    const { result } = renderHook(() => ({ q: useHandymanProfile(), m: useUpdateProfile() }), { wrapper });
    await waitFor(() => expect(result.current.q.isSuccess).toBe(true));

    const refetched = { ...full, hourlyRate: '250' };
    service.getProfile.mockResolvedValue(refetched as never);
    await act(async () => {
      await result.current.m.mutateAsync({ hourlyRate: 250 });
    });

    expect(service.getProfile).toHaveBeenCalledTimes(2);
    expect(client.getQueryData(KEY)).toEqual(refetched);
  });

  it('stays pending until the profile refetch after completion has finished', async () => {
    const { client, wrapper } = profileSetup();
    service.getProfile.mockResolvedValue({ id: 'hp', verificationStatus: 'UNVERIFIED' } as never);
    service.completeProfile.mockResolvedValue({ id: 'hp', verificationStatus: 'PROFILE_COMPLETE' } as never);

    const { result } = renderHook(() => ({ q: useHandymanProfile(), m: useCompleteProfile() }), { wrapper });
    await waitFor(() => expect(result.current.q.isSuccess).toBe(true));

    let resolveGet!: (v: unknown) => void;
    service.getProfile.mockImplementationOnce(() => new Promise((r) => (resolveGet = r)) as never);
    let settled = false;
    let completing!: Promise<unknown>;
    act(() => {
      completing = result.current.m.mutateAsync({} as never).then(() => (settled = true));
    });

    await waitFor(() => expect(service.getProfile).toHaveBeenCalledTimes(2));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
    // The save has returned but the refetch has not: still pending, so the page keeps submit disabled.
    expect(settled).toBe(false);
    expect(result.current.m.isPending).toBe(true);

    await act(async () => {
      resolveGet({ id: 'hp', verificationStatus: 'PROFILE_COMPLETE' });
      await completing;
    });
    expect(settled).toBe(true);
    expect(client.getQueryData(KEY)).toEqual({ id: 'hp', verificationStatus: 'PROFILE_COMPLETE' });
  });
});
