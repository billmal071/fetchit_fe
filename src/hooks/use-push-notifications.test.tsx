import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { toast } from 'sonner';
import { usePushNotifications } from './use-push-notifications';
import { pushService } from '@/lib/push';
import {
  getPushOwner,
  isPushCleanupPending,
  isPushEnableInProgress,
  markPushCleanupPending,
  notePushSessionEnd,
  PUSH_OWNER_KEY,
  PUSH_SESSION_END_KEY,
  setPushGuardDrop,
  setPushOwner,
} from '@/lib/push-session';

const mockUser: { data: { id: string } | undefined; isLoading: boolean } = {
  data: { id: 'u1' },
  isLoading: false,
};
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => mockUser }));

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
  const getSubscription = jest.fn().mockResolvedValue(opts.existing ?? null);
  const pushManager = {
    getSubscription,
    // Like the browser: once subscribed, the subscription is what lookups return.
    subscribe: jest.fn().mockImplementation(async () => {
      getSubscription.mockResolvedValue(created);
      return created;
    }),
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
    localStorage.clear();
    mockUser.data = { id: 'u1' };
    mockUser.isLoading = false;
    svc.subscribe.mockResolvedValue(undefined);
    svc.getConfig.mockResolvedValue({ enabled: true, publicKey: 'AQID' });
  });
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    delete (window as unknown as Record<string, unknown>).PushManager;
    delete (window as unknown as Record<string, unknown>).Notification;
  });

  it('re-POSTs an existing subscription once so the server rebinds it', async () => {
    setPushOwner('u1');
    setupBrowser({ existing: makeSub() });
    const { result, rerender } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalledTimes(1));
    expect(svc.subscribe.mock.calls[0][0].endpoint).toBe('https://push/e1');
    rerender();
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    expect(svc.subscribe).toHaveBeenCalledTimes(1);
  });

  it('swallows rebind errors', async () => {
    setPushOwner('u1');
    setupBrowser({ existing: makeSub() });
    svc.subscribe.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalled());
    expect(result.current.status).toBe('subscribed');
  });

  it('does not rebind when permission is not granted', async () => {
    setPushOwner('u1');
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
    setPushOwner('u1');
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
    setPushOwner('u1');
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

  it('enable(): unsubscribes a reused subscription owned by another user when the POST fails', async () => {
    setPushOwner('a');
    const existing = makeSub();
    setupBrowser({ existing });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    svc.subscribe.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await result.current.enable();
    });
    expect(existing.unsubscribe).toHaveBeenCalled();
  });

  it('enable(): waits for an in-flight guard drop before looking up the subscription', async () => {
    const { pushManager, created } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    let finish: () => void = () => {};
    setPushGuardDrop(new Promise<void>((r) => (finish = r)));
    pushManager.getSubscription.mockClear();
    let done = false;
    let p: Promise<void> = Promise.resolve();
    await act(async () => {
      p = result.current.enable().then(() => {
        done = true;
      });
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(pushManager.getSubscription).not.toHaveBeenCalled();
    expect(done).toBe(false);
    await act(async () => {
      finish();
      await p;
    });
    expect(pushManager.getSubscription).toHaveBeenCalled();
    expect(created.unsubscribe).not.toHaveBeenCalled();
  });

  it('never adopts a subscription owned by someone else', async () => {
    setPushOwner('other');
    setupBrowser({ existing: makeSub() });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    expect(svc.subscribe).not.toHaveBeenCalled();
  });

  it('does not adopt a subscription with no recorded owner', async () => {
    setupBrowser({ existing: makeSub() });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    expect(svc.subscribe).not.toHaveBeenCalled();
  });

  it('enable() records the current user as owner after the POST succeeds', async () => {
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    await act(async () => {
      await result.current.enable();
    });
    expect(getPushOwner()).toBe('u1');
    expect(result.current.status).toBe('subscribed');
  });

  it.each([
    ['is gone', null],
    ['was replaced by another one', makeSub('https://push/other')],
  ])(
    'enable() reports failure and records no owner when the subscription %s after the POST',
    async (_case, after) => {
      const { pushManager } = setupBrowser({ existing: null });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      // Another tab's cleanup removed it while the registration request was pending.
      svc.subscribe.mockImplementation(async () => {
        pushManager.getSubscription.mockResolvedValue(after);
      });
      markPushCleanupPending();
      await act(async () => {
        await result.current.enable();
      });
      expect(svc.subscribe).toHaveBeenCalledTimes(1);
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(isPushEnableInProgress('u1')).toBe(false);
      // The interrupted cleanup was held off by this enable; it is finished
      // as soon as the enable fails, not left for the next page load.
      await waitFor(() => expect(isPushCleanupPending()).toBe(false));
      if (after) expect(after.unsubscribe).toHaveBeenCalledTimes(1);
    }
  );

  it('enable() settles a pending logout cleanup once it owns the subscription', async () => {
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    markPushCleanupPending();
    await act(async () => {
      await result.current.enable();
    });
    expect(getPushOwner()).toBe('u1');
    expect(isPushCleanupPending()).toBe(false);
  });

  it.each([
    ['in this tab', () => notePushSessionEnd()],
    // Another tab only shares storage: its logout shows up as a new token.
    ['in another tab', () => localStorage.setItem(PUSH_SESSION_END_KEY, 'other-tab-logout')],
  ])(
    'enable() does not take ownership or settle the cleanup of a logout that began %s while it was running',
    async (_case, sessionEnds) => {
      const { created } = setupBrowser({ existing: null });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      // The logout starts while the registration request is pending: it clears
      // the owner and leaves its recovery record. The endpoint is still there.
      svc.subscribe.mockImplementation(async () => {
        sessionEnds();
        markPushCleanupPending();
        expect(isPushEnableInProgress('u1')).toBe(true);
      });
      await act(async () => {
        await result.current.enable();
      });
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
      // The logout's cleanup is finished as soon as the enable lets go of it.
      await waitFor(() => expect(created.unsubscribe).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(isPushCleanupPending()).toBe(false));
    }
  );

  it('enable() keeps the pending cleanup when the owner could not be stored', async () => {
    const { created } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    markPushCleanupPending();
    const realSetItem = Storage.prototype.setItem;
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      key: string,
      value: string
    ) {
      if (key === PUSH_OWNER_KEY) throw new Error('QuotaExceededError');
      realSetItem.call(this, key, value);
    });
    try {
      await act(async () => {
        await result.current.enable();
      });
    } finally {
      setItem.mockRestore();
    }
    expect(getPushOwner()).toBeNull();
    // Unowned, so the interrupted cleanup is still owed for the next page load.
    expect(isPushCleanupPending()).toBe(true);
    expect(created.unsubscribe).not.toHaveBeenCalled();
  });

  it('enable() finishes a pending logout cleanup when it fails', async () => {
    const previous = makeSub('https://push/previous');
    setupBrowser({ existing: previous });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    markPushCleanupPending();
    (Notification.requestPermission as jest.Mock).mockRejectedValue(new Error('prompt failed'));
    await act(async () => {
      await result.current.enable();
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(previous.unsubscribe).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(isPushCleanupPending()).toBe(false));
  });

  it('enable() marks itself in progress for the whole flow, and clears the mark after', async () => {
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));

    // First call only: once subscribed, the hook re-POSTs to rebind (not part of enable()).
    let duringPost = false;
    svc.subscribe.mockImplementationOnce(async () => {
      duringPost = isPushEnableInProgress('u1');
    });
    await act(async () => {
      await result.current.enable();
    });

    expect(duringPost).toBe(true);
    expect(isPushEnableInProgress('u1')).toBe(false);
  });

  it('enable() clears the in-progress mark when it fails', async () => {
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    svc.subscribe.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await result.current.enable();
    });
    expect(isPushEnableInProgress('u1')).toBe(false);
  });

  it('enable() does not set the owner when the POST fails', async () => {
    setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    svc.subscribe.mockRejectedValue(new Error('nope'));
    await act(async () => {
      await result.current.enable();
    });
    expect(getPushOwner()).toBeNull();
  });

  it('enable() does not subscribe when the user is unknown', async () => {
    mockUser.data = undefined;
    const { pushManager } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    await act(async () => {
      await result.current.enable();
    });
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(svc.subscribe).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
  });

  it('disable() clears the owner', async () => {
    setPushOwner('u1');
    setupBrowser({ existing: makeSub() });
    svc.unsubscribe.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    await act(async () => {
      await result.current.disable();
    });
    expect(getPushOwner()).toBeNull();
    expect(result.current.status).toBe('unsubscribed');
  });

  it('hydrates without a mismatch: server renders unsupported, then updates after mount', async () => {
    setupBrowser({ existing: null });
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const container = document.createElement('div');
    document.body.appendChild(container);
    // Server HTML: the server snapshot is always "unsupported".
    container.innerHTML = renderToString(wrapper({ children: <Probe /> }));
    expect(container.textContent).toBe('unsupported');
    let root!: Root;
    await act(async () => {
      root = hydrateRoot(container, wrapper({ children: <Probe /> }));
    });
    await waitFor(() => expect(container.textContent).toBe('unsubscribed'));
    expect(errorSpy).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    container.remove();
    errorSpy.mockRestore();
  });
});

function Probe() {
  return <span>{usePushNotifications().status}</span>;
}
