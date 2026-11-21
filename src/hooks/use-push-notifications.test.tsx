import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { usePushNotifications } from './use-push-notifications';
import { pushService } from '@/lib/push';

jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/lib/push', () => {
  const actual = jest.requireActual('@/lib/push');
  return {
    ...actual,
    pushService: { getConfig: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() },
    subscriptionToBody: (s: { endpoint: string }) => ({
      endpoint: s.endpoint,
      keys: { p256dh: 'a', auth: 'b' },
    }),
  };
});

const svc = pushService as unknown as Record<'getConfig' | 'subscribe' | 'unsubscribe', jest.Mock>;

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function makeSub(endpoint = 'https://push/e1') {
  return {
    endpoint,
    getKey: () => new Uint8Array([1]).buffer,
    unsubscribe: jest.fn().mockResolvedValue(true),
  };
}

function setupBrowser(opts: { existing?: ReturnType<typeof makeSub> | null; permission?: string }) {
  const created = makeSub('https://push/new');
  const pushManager = {
    getSubscription: jest.fn().mockResolvedValue(opts.existing ?? null),
    subscribe: jest.fn().mockResolvedValue(created),
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    value: {
      getRegistration: jest.fn().mockResolvedValue({ pushManager }),
      register: jest.fn().mockResolvedValue({ pushManager }),
      ready: Promise.resolve({}),
    },
    configurable: true,
  });
  (window as unknown as Record<string, unknown>).PushManager = class {};
  (window as unknown as Record<string, unknown>).Notification = Object.assign(class {}, {
    permission: opts.permission ?? 'granted',
    requestPermission: jest.fn().mockResolvedValue('granted'),
  });
  return { created, pushManager };
}

describe('usePushNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    svc.subscribe.mockResolvedValue(undefined);
    svc.getConfig.mockResolvedValue({ enabled: true, publicKey: 'AQID' });
  });
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    delete (window as unknown as Record<string, unknown>).PushManager;
    delete (window as unknown as Record<string, unknown>).Notification;
  });

  it('re-POSTs an existing subscription once so the server rebinds it', async () => {
    setupBrowser({ existing: makeSub() });
    const { result, rerender } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalledTimes(1));
    expect(svc.subscribe.mock.calls[0][0].endpoint).toBe('https://push/e1');
    rerender();
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    expect(svc.subscribe).toHaveBeenCalledTimes(1);
  });

  it('swallows rebind errors', async () => {
    setupBrowser({ existing: makeSub() });
    svc.subscribe.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalled());
    expect(result.current.status).toBe('subscribed');
  });

  it('does not rebind when permission is not granted', async () => {
    setupBrowser({ existing: makeSub(), permission: 'default' });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    expect(svc.subscribe).not.toHaveBeenCalled();
  });

  it.each([
    ['the config call fails', () => svc.getConfig.mockRejectedValue(new Error('x'))],
    [
      'the server reports enabled:false',
      () => svc.getConfig.mockResolvedValue({ enabled: false, publicKey: null }),
    ],
  ])('stays "subscribed" (toggle renders) when %s', async (_n, arrange) => {
    arrange();
    setupBrowser({ existing: makeSub() });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    expect(svc.subscribe).not.toHaveBeenCalled();
  });

  it('is disabled-by-server when not subscribed and push is off', async () => {
    svc.getConfig.mockResolvedValue({ enabled: false, publicKey: null });
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('disabled-by-server'));
  });

  it('enable(): unsubscribes a subscription it created when the POST fails', async () => {
    const { created } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    svc.subscribe.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await result.current.enable();
    });
    expect(created.unsubscribe).toHaveBeenCalled();
  });

  it('enable(): keeps a reused subscription when the POST fails', async () => {
    const existing = makeSub();
    setupBrowser({ existing });
    svc.getConfig.mockResolvedValue({ enabled: true, publicKey: 'AQID' });
    // Make the mount-time inspection see no subscription, but enable() find one.
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalled()); // rebind
    svc.subscribe.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await result.current.enable();
    });
    expect(existing.unsubscribe).not.toHaveBeenCalled();
  });
});
