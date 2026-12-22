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
const never = () => new Promise<never>(() => {});

describe('useUpdateProfile', () => {
  beforeEach(() => jest.resetAllMocks());

  it('writes the returned editable values immediately, keeping user/documents, then invalidates', async () => {
    const { client, wrapper } = profileSetup();
    const full = { id: 'hp', hourlyRate: '100', bio: 'old bio', user: { id: 'u' }, documents: [{ id: 'd' }] };
    client.setQueryData(KEY, full);
    const spy = jest.spyOn(client, 'invalidateQueries');
    // PATCH returns the bare row, without user/documents.
    service.updateProfile.mockResolvedValue({ id: 'hp', hourlyRate: '250' } as never);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ hourlyRate: 250 });
    });

    expect(client.getQueryData(KEY)).toEqual({ ...full, hourlyRate: '250' });
    expect(spy).toHaveBeenCalledWith({ queryKey: KEY });
  });

  it('does not let a stale remount seed the old rate after a save while the GET is slow', async () => {
    const { client, wrapper } = profileSetup();
    client.setQueryData(KEY, { id: 'hp', hourlyRate: '100', bio: 'old bio', user: { id: 'u' } });
    service.updateProfile.mockResolvedValue({ id: 'hp', hourlyRate: '250' } as never);
    service.getProfile.mockImplementation(never);

    const { result, unmount } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ hourlyRate: 250 });
    });
    unmount();

    // Return to the page: a fresh editor reads the cache while the GET is still pending.
    const { result: reread } = renderHook(() => useHandymanProfile(), { wrapper });
    expect(reread.current.data?.hourlyRate).toBe('250');
    expect(reread.current.data?.bio).toBe('old bio');
  });

  // No observer is mounted on purpose: with one, the follow-up invalidateQueries would itself
  // cancel and refetch, hiding whether applyProfileResponse's own cancelQueries did anything.
  it('wins over a GET that was already in flight when the save returned', async () => {
    const { client, wrapper } = profileSetup();
    client.setQueryData(KEY, { id: 'hp', hourlyRate: '100', user: { id: 'u' } });
    let resolveStale!: (v: unknown) => void;
    service.getProfile.mockImplementationOnce(() => new Promise((r) => (resolveStale = r)) as never);
    service.updateProfile.mockResolvedValue({ id: 'hp', hourlyRate: '250' } as never);

    const inFlight = client
      .fetchQuery({ queryKey: KEY, queryFn: () => service.getProfile(), staleTime: 0 })
      .catch(() => undefined);
    expect(client.isFetching({ queryKey: KEY })).toBe(1);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ hourlyRate: 250 });
    });
    expect(client.isFetching({ queryKey: KEY })).toBe(0);

    await act(async () => {
      resolveStale({ id: 'hp', hourlyRate: '100', user: { id: 'u' } });
      await inFlight;
    });
    expect((client.getQueryData(KEY) as { hourlyRate: string }).hourlyRate).toBe('250');
  });

  it('after an account switch, neither cancels the successor read nor merges into its profile', async () => {
    const { client, wrapper } = profileSetup();
    client.setQueryData(KEY, { id: 'hp-a', hourlyRate: '100', user: { id: 'ua' } });
    let resolveSave!: (v: unknown) => void;
    service.updateProfile.mockImplementation(() => new Promise((r) => (resolveSave = r)) as never);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    let saving!: Promise<unknown>;
    act(() => {
      saving = result.current.mutateAsync({ hourlyRate: 250 });
    });

    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());

    // Account B signs in while A's save is in flight; B's profile read is pending.
    client.setQueryData(KEY, { id: 'hp-b', hourlyRate: '900', user: { id: 'ub' } });
    let resolveB!: (v: unknown) => void;
    service.getProfile.mockImplementationOnce(() => new Promise((r) => (resolveB = r)) as never);
    const readB = client.fetchQuery({ queryKey: KEY, queryFn: () => service.getProfile(), staleTime: 0 });

    await act(async () => {
      resolveSave({ id: 'hp-a', hourlyRate: '250' });
      await saving;
    });

    // B's read survived and A's edit was not written under B's profile.
    expect(client.isFetching({ queryKey: KEY })).toBe(1);
    expect(client.getQueryData(KEY)).toEqual({ id: 'hp-b', hourlyRate: '900', user: { id: 'ub' } });
    await act(async () => {
      resolveB({ id: 'hp-b', hourlyRate: '900', user: { id: 'ub' }, bio: 'b' });
      await readB;
    });
    expect(client.getQueryData(KEY)).toMatchObject({ id: 'hp-b', hourlyRate: '900', bio: 'b' });
  });
});

const jwt = (sub: string) => `h.${btoa(JSON.stringify({ sub }))}.s`;
const signInAs = (sub: string) => localStorage.setItem('accessToken', jwt(sub));

describe('useUpdateProfile session identity (empty cache)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
  });
  afterAll(() => localStorage.clear());

  it('ignores a late predecessor response after an account switch with an empty cache', async () => {
    const { client, wrapper } = profileSetup();
    signInAs('user-a');
    let resolveSave!: (v: unknown) => void;
    service.updateProfile.mockImplementation(() => new Promise((r) => (resolveSave = r)) as never);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    let saving!: Promise<unknown>;
    act(() => {
      saving = result.current.mutateAsync({ hourlyRate: 250 });
    });
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());

    // B signs in; cache is empty and B's GET is in flight.
    client.clear();
    signInAs('user-b');
    let resolveB!: (v: unknown) => void;
    service.getProfile.mockImplementationOnce(() => new Promise((r) => (resolveB = r)) as never);
    const readB = client.fetchQuery({ queryKey: KEY, queryFn: () => service.getProfile(), staleTime: 0 });

    await act(async () => {
      resolveSave({ id: 'hp-a', hourlyRate: '250' });
      await saving;
    });

    expect(client.isFetching({ queryKey: KEY })).toBe(1); // B's read not cancelled
    expect(client.getQueryData(KEY)).toBeUndefined(); // A's row not installed
    await act(async () => {
      resolveB({ id: 'hp-b', hourlyRate: '900' });
      await readB;
    });
    expect(client.getQueryData(KEY)).toMatchObject({ id: 'hp-b', hourlyRate: '900' });
  });

  it("lets the successor's own save write its row", async () => {
    const { client, wrapper } = profileSetup();
    signInAs('user-b');
    service.updateProfile.mockResolvedValue({ id: 'hp-b', hourlyRate: '700' } as never);
    service.getProfile.mockImplementation(never);

    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ hourlyRate: 700 });
    });
    expect(client.getQueryData(KEY)).toEqual({ id: 'hp-b', hourlyRate: '700' });
  });
});

describe('useCompleteProfile', () => {
  beforeEach(() => jest.resetAllMocks());

  it('applies the returned status and values to the cached profile while the GET is slow', async () => {
    const { client, wrapper } = profileSetup();
    const cached = { id: 'hp', verificationStatus: 'UNVERIFIED', bio: 'old', user: { id: 'u' }, documents: [{ id: 'd' }] };
    client.setQueryData(KEY, cached);
    const spy = jest.spyOn(client, 'invalidateQueries');
    service.completeProfile.mockResolvedValue({
      id: 'hp',
      verificationStatus: 'PROFILE_COMPLETE',
      bio: 'new bio here',
      hourlyRate: '300',
    } as never);
    service.getProfile.mockImplementation(never);

    const { result } = renderHook(() => useCompleteProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({} as never);
    });

    expect(client.getQueryData(KEY)).toEqual({
      ...cached,
      verificationStatus: 'PROFILE_COMPLETE',
      bio: 'new bio here',
      hourlyRate: '300',
    });
    expect(spy).toHaveBeenCalledWith({ queryKey: KEY });
  });

  it('keeps the completed status when the follow-up GET fails', async () => {
    const { client, wrapper } = profileSetup();
    client.setQueryData(KEY, { id: 'hp', verificationStatus: 'UNVERIFIED', user: { id: 'u' } });
    service.completeProfile.mockResolvedValue({ id: 'hp', verificationStatus: 'PROFILE_COMPLETE' } as never);
    service.getProfile.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => ({ q: useHandymanProfile(), c: useCompleteProfile() }), { wrapper });
    await waitFor(() => expect(result.current.q.isFetching).toBe(false));
    await act(async () => {
      await result.current.c.mutateAsync({} as never);
    });
    await waitFor(() => expect(service.getProfile).toHaveBeenCalled());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect((client.getQueryData(KEY) as { verificationStatus: string }).verificationStatus).toBe('PROFILE_COMPLETE');
  });

  it('creates the cache entry from the response when no profile is cached', async () => {
    const { client, wrapper } = profileSetup();
    service.completeProfile.mockResolvedValue({
      id: 'hp',
      verificationStatus: 'PROFILE_COMPLETE',
      hourlyRate: '300',
    } as never);
    service.getProfile.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useCompleteProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({} as never);
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(client.getQueryData(KEY)).toEqual({
      id: 'hp',
      verificationStatus: 'PROFILE_COMPLETE',
      hourlyRate: '300',
    });
  });
});
