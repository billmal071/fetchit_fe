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
    client.setQueryData(['user', 'me'], { id: 'u' });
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
    client.setQueryData(['user', 'me'], { id: 'u' });
    client.setQueryData(['handyman', 'profile'], {
      id: 'hp', bio: 'old', user: { id: 'u' }, documents: [{ id: 'd' }], categoryIds: ['c1'], categories: [{ id: 'c1' }],
    });
    // A PATCH without categoryIds answers without `categories`.
    service.updateProfile.mockResolvedValue({ id: 'hp', bio: 'new' } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'new' });
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      bio: 'new', user: { id: 'u' }, documents: [{ id: 'd' }], categoryIds: ['c1'],
      categories: [{ id: 'c1' }],
    });
  });
});

describe('useCompleteProfile', () => {
  it('merges the confirmed status into the cached profile', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    client.setQueryData(['user', 'me'], { id: 'u' });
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
    client.setQueryData(['user', 'me'], { id: 'u' });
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

describe('profile saves and category / session safety', () => {
  const setup = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    jest.spyOn(client, 'invalidateQueries').mockResolvedValue(undefined);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return { client, wrapper };
  };

  it('merges the accepted input categoryIds when the response omits categories', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['user', 'me'], { id: 'u1' });
    client.setQueryData(['service-categories'], [{ id: 'c1', name: 'A' }, { id: 'c2', name: 'B' }]);
    client.setQueryData(['handyman', 'profile'], {
      id: 'hp', bio: 'old', user: { id: 'u1' }, documents: [{ id: 'd' }],
      verificationStatus: 'PROFILE_COMPLETE', categoryIds: ['c1'], categories: [{ id: 'c1', name: 'A' }],
    });
    service.updateProfile.mockResolvedValue({ id: 'hp', bio: 'new' } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ categoryIds: ['c2'] } as never);
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      bio: 'new',
      categoryIds: ['c2'],
      categories: [{ id: 'c2', name: 'B' }],
      user: { id: 'u1' },
      documents: [{ id: 'd' }],
      verificationStatus: 'PROFILE_COMPLETE',
    });
  });

  it('prefers the categories the server confirmed over the submitted ids', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['user', 'me'], { id: 'u1' });
    client.setQueryData(['service-categories'], [{ id: 'c1', name: 'A' }, { id: 'c2', name: 'B' }]);
    client.setQueryData(['handyman', 'profile'], { id: 'hp', categoryIds: ['c1'], categories: [{ id: 'c1', name: 'A' }] });
    // The service has already unwrapped the join rows the API sends.
    service.updateProfile.mockResolvedValue({
      id: 'hp', categoryIds: ['c3'], categories: [{ id: 'c3', name: 'C' }],
    } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ categoryIds: ['c2'] } as never);
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      categoryIds: ['c3'],
      categories: [{ id: 'c3', name: 'C' }],
    });
  });

  it('clears the cached categories when the response carries an empty list', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['user', 'me'], { id: 'u' });
    client.setQueryData(['service-categories'], [{ id: 'c1', name: 'A' }, { id: 'c2', name: 'B' }]);
    client.setQueryData(['handyman', 'profile'], { id: 'hp', categoryIds: ['c1'], categories: [{ id: 'c1', name: 'A' }] });
    // Present but empty: the server confirmed there are none, whatever was sent.
    service.updateProfile.mockResolvedValue({ id: 'hp', categories: [], categoryIds: [] } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ categoryIds: ['c2'] } as never);
    });
    const cached = client.getQueryData<{ categoryIds: string[]; categories: unknown[] }>(['handyman', 'profile']);
    expect(cached?.categoryIds).toEqual([]);
    expect(cached?.categories).toEqual([]);
  });

  it('keeps cached categories when neither response nor input carries any', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(['user', 'me'], { id: 'u1' });
    client.setQueryData(['handyman', 'profile'], { id: 'hp', categoryIds: ['c1'], categories: [{ id: 'c1' }] });
    service.updateProfile.mockResolvedValue({ id: 'hp', bio: 'x' } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'x' });
    });
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      categoryIds: ['c1'],
      categories: [{ id: 'c1' }],
    });
  });

  it.each([
    ['update', useUpdateProfile, 'updateProfile'],
    ['complete', useCompleteProfile, 'completeProfile'],
  ] as const)('does not write a late %s save into the next account cache', async (_n, hook, method) => {
    const { client, wrapper } = setup();
    client.setQueryData(['user', 'me'], { id: 'u1' });
    let resolve!: (p: unknown) => void;
    (service[method] as jest.Mock).mockClear();
    (service[method] as jest.Mock).mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderHook(() => hook(), { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync({ bio: 'b' } as never);
    });
    await waitFor(() => expect(service[method]).toHaveBeenCalledTimes(1));
    // Logout, then another account signs in and loads its own profile.
    client.clear();
    client.setQueryData(['user', 'me'], { id: 'u2' });
    client.setQueryData(['handyman', 'profile'], { id: 'hp2', bio: 'other', categoryIds: ['z'] });
    await act(async () => {
      resolve({ id: 'hp1', bio: 'mine', verificationStatus: 'PROFILE_COMPLETE', categoryIds: ['c1'] });
      await pending;
    });
    expect(client.getQueryData(['handyman', 'profile'])).toEqual({
      id: 'hp2', bio: 'other', categoryIds: ['z'],
    });
  });

  const jwt = (sub: string) => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, '')}.s`;

  afterEach(() => localStorage.clear());

  const relations = {
    user: { id: 'u1', email: 'one@example.com', phone: '+2348000000001' },
    documents: [{ id: 'd1', fileUrl: 'https://files/u1-id.png' }],
  };

  it('keeps the cached user and documents when the cached profile is the saved record owner', async () => {
    const { client, wrapper } = setup();
    localStorage.setItem('accessToken', jwt('u1'));
    client.setQueryData(['handyman', 'profile'], { id: 'hp1', userId: 'u1', bio: 'old', ...relations });
    service.updateProfile.mockResolvedValue({ id: 'hp1', userId: 'u1', bio: 'new' } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'new' });
    });
    expect(client.getQueryData(['handyman', 'profile'])).toEqual({
      id: 'hp1', userId: 'u1', bio: 'new', ...relations,
    });
  });

  it.each([
    ['with no /users/me cached', undefined],
    ['with /users/me already naming the successor', { id: 'u2' }],
  ])("does not carry another account's cached user or documents into the save (%s)", async (_case, me) => {
    const { client, wrapper } = setup();
    // The tab still holds u1's profile; u2 signed in elsewhere and saves here.
    localStorage.setItem('accessToken', jwt('u2'));
    if (me) client.setQueryData(['user', 'me'], me);
    client.setQueryData(['handyman', 'profile'], {
      id: 'hp1', userId: 'u1', bio: 'old', categoryIds: ['c1'], categories: [{ id: 'c1' }], ...relations,
    });
    service.updateProfile.mockResolvedValue({ id: 'hp2', userId: 'u2', bio: 'mine' } as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'mine' });
    });
    // The save still lands, as the saved record alone.
    expect(client.getQueryData(['handyman', 'profile'])).toEqual({ id: 'hp2', userId: 'u2', bio: 'mine' });
  });

  it('still merges a save when /users/me has no cached data (ownership from the token)', async () => {
    const { client, wrapper } = setup();
    localStorage.setItem('accessToken', jwt('u1'));
    service.completeProfile.mockResolvedValue({
      id: 'hp', verificationStatus: 'PROFILE_COMPLETE', bio: 'b',
    } as never);
    const { result } = renderHook(() => useCompleteProfile(), { wrapper });
    await act(async () => {
      await result.current.mutateAsync({ bio: 'b' } as never);
    });
    // No /users/me, no cached profile: the confirmed status must still be recorded.
    expect(client.getQueryData(['handyman', 'profile'])).toMatchObject({
      verificationStatus: 'PROFILE_COMPLETE',
    });
  });

  it('does not merge when the token switches to another account mid-save, even with no /users/me', async () => {
    const { client, wrapper } = setup();
    localStorage.setItem('accessToken', jwt('u1'));
    let resolve!: (p: unknown) => void;
    service.updateProfile.mockReturnValue(new Promise((r) => (resolve = r)) as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync({ bio: 'b' });
    });
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    localStorage.setItem('accessToken', jwt('u2'));
    await act(async () => {
      resolve({ id: 'hp1', bio: 'mine' });
      await pending;
    });
    expect(client.getQueryData(['handyman', 'profile'])).toBeUndefined();
  });
  it('does not merge when the token names the owner again but the cached account is another user', async () => {
    const { client, wrapper } = setup();
    localStorage.setItem('accessToken', jwt('u1'));
    let resolve!: (p: unknown) => void;
    service.updateProfile.mockReturnValue(new Promise((r) => (resolve = r)) as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync({ bio: 'b' });
    });
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    // B signed in and loaded; A's late refresh then reinstalled A's token.
    client.setQueryData(['user', 'me'], { id: 'u2' });
    client.setQueryData(['handyman', 'profile'], { id: 'hp2', bio: 'other' });
    await act(async () => {
      resolve({ id: 'hp1', bio: 'mine' });
      await pending;
    });
    expect(client.getQueryData(['handyman', 'profile'])).toEqual({ id: 'hp2', bio: 'other' });
  });

  it("does not invalidate the successor's profile or dashboard when the guard refuses a late save", async () => {
    // Real invalidation here: a refetch would run under the reinstalled token.
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    localStorage.setItem('accessToken', jwt('u1'));
    let resolve!: (p: unknown) => void;
    service.updateProfile.mockReturnValue(new Promise((r) => (resolve = r)) as never);
    const { result } = renderHook(() => useUpdateProfile(), { wrapper });
    let pending!: Promise<unknown>;
    act(() => {
      pending = result.current.mutateAsync({ bio: 'b' });
    });
    await waitFor(() => expect(service.updateProfile).toHaveBeenCalled());
    // B signed in and loaded; A's late refresh then reinstalled A's token.
    client.setQueryData(['user', 'me'], { id: 'u2' });
    client.setQueryData(['handyman', 'profile'], { id: 'hp2', bio: 'other' });
    client.setQueryData(['handyman', 'dashboard'], { owner: 'u2' });
    await act(async () => {
      resolve({ id: 'hp1', bio: 'mine' });
      await pending;
    });
    expect(client.getQueryState(['handyman', 'profile'])?.isInvalidated).toBe(false);
    expect(client.getQueryState(['handyman', 'dashboard'])?.isInvalidated).toBe(false);
    expect(client.getQueryData(['handyman', 'profile'])).toEqual({ id: 'hp2', bio: 'other' });
  });
});
