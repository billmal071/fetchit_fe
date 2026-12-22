import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { HandymanApplication } from '@/types/handyman';
import { handymanService } from '@/lib/handyman';
import {
  handymanKeys,
  useApplyToRequest,
  useCompleteProfile,
  useHandymanDashboard,
  useHandymanProfile,
  useSubmitDocuments,
  useUpdateProfile,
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
    getProfile: jest.fn(),
    getDashboard: jest.fn(),
    updateProfile: jest.fn(),
    completeProfile: jest.fn(),
    submitDocuments: jest.fn(),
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

describe('profile mutations', () => {
  beforeEach(() => jest.resetAllMocks());

  // GET /handyman/profile includes the user and documents relations.
  const FULL = {
    id: 'hp-1',
    verificationStatus: 'UNVERIFIED',
    hourlyRate: 100,
    updatedAt: '2026-01-01T00:00:00.000Z',
    user: { id: 'u-1', username: 'Bola' },
    documents: [{ id: 'doc-1' }],
  };
  const never = () => new Promise<never>(() => {});

  function setup() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return { client, wrapper };
  }

  async function withCachedProfile<T>(useMutationHook: () => T) {
    const { client, wrapper } = setup();
    service.getProfile.mockResolvedValueOnce(FULL as never);
    const view = renderHook(() => ({ q: useHandymanProfile(), m: useMutationHook() }), { wrapper });
    await waitFor(() => expect(view.result.current.q.isSuccess).toBe(true));
    return { client, view };
  }

  it('merges a partial PATCH response into the cached profile, keeping user and documents', async () => {
    const { client, view } = await withCachedProfile(useUpdateProfile);
    // The PATCH response is the bare row, without user/documents.
    service.updateProfile.mockResolvedValue({
      id: 'hp-1',
      hourlyRate: 250,
      updatedAt: '2026-01-02T00:00:00.000Z',
    } as never);
    service.getProfile.mockImplementation(never);

    await act(async () => {
      await view.result.current.m.mutateAsync({ hourlyRate: 250 });
    });

    // Installed before the background refetch returns.
    expect(client.getQueryData(handymanKeys.profile())).toEqual({
      ...FULL,
      hourlyRate: 250,
      updatedAt: '2026-01-02T00:00:00.000Z',
    });
    expect(service.getProfile).toHaveBeenCalledTimes(2);
  });

  it('keeps the returned values and completed status when the refetch fails', async () => {
    const { client, view } = await withCachedProfile(useCompleteProfile);
    service.completeProfile.mockResolvedValue({
      id: 'hp-1',
      verificationStatus: 'PROFILE_COMPLETE',
      hourlyRate: 300,
    } as never);
    service.getProfile.mockRejectedValue(new Error('offline'));

    await act(async () => {
      await view.result.current.m.mutateAsync({} as never);
    });
    await waitFor(() => expect(view.result.current.q.isError).toBe(true));

    expect(client.getQueryData(handymanKeys.profile())).toEqual({
      ...FULL,
      verificationStatus: 'PROFILE_COMPLETE',
      hourlyRate: 300,
    });
  });

  it('leaves the cache alone when the response belongs to a different profile', async () => {
    const { client, view } = await withCachedProfile(useUpdateProfile);
    service.updateProfile.mockResolvedValue({ id: 'other', hourlyRate: 999 } as never);
    service.getProfile.mockImplementation(never);

    await act(async () => {
      await view.result.current.m.mutateAsync({ hourlyRate: 999 });
    });

    expect(client.getQueryData(handymanKeys.profile())).toEqual(FULL);
  });

  it('installs the response when nothing is cached yet', async () => {
    const { client, wrapper } = setup();
    const returned = { id: 'hp-1', verificationStatus: 'PROFILE_COMPLETE' };
    service.completeProfile.mockResolvedValue(returned as never);
    const { result } = renderHook(() => useCompleteProfile(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({} as never);
    });

    expect(client.getQueryData(handymanKeys.profile())).toEqual(returned);
  });

  it('keeps user and documents when documents are submitted', async () => {
    const { client, view } = await withCachedProfile(useSubmitDocuments);
    service.submitDocuments.mockResolvedValue({
      id: 'hp-1',
      verificationStatus: 'DOCUMENTS_SUBMITTED',
    } as never);
    service.getProfile.mockImplementation(never);

    await act(async () => {
      await view.result.current.m.mutateAsync();
    });

    expect(client.getQueryData(handymanKeys.profile())).toEqual({
      ...FULL,
      verificationStatus: 'DOCUMENTS_SUBMITTED',
    });
  });

  it('settles the save while the dashboard refetch is still in flight', async () => {
    const { client, wrapper } = setup();
    service.getProfile.mockResolvedValue(FULL as never);
    service.getDashboard.mockResolvedValueOnce({} as never);
    const { result } = renderHook(
      () => ({ p: useHandymanProfile(), d: useHandymanDashboard(), m: useUpdateProfile() }),
      { wrapper }
    );
    await waitFor(() => expect(result.current.d.isSuccess).toBe(true));
    service.getDashboard.mockImplementation(never);
    service.updateProfile.mockResolvedValue({ id: 'hp-1', hourlyRate: 250 } as never);

    await act(async () => {
      await result.current.m.mutateAsync({ hourlyRate: 250 });
    });

    expect(service.getDashboard).toHaveBeenCalledTimes(2);
    expect(client.getQueryState(handymanKeys.dashboard())?.fetchStatus).toBe('fetching');
    expect(result.current.m.isPending).toBe(false);
  });
});
