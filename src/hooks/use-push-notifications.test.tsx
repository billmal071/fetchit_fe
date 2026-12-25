import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { toast } from 'sonner';
import { usePushNotifications } from './use-push-notifications';
import { pushService } from '@/lib/push';
import {
  endPushSession,
  getPushOwner,
  isPushCleanupPending,
  isPushEnableInProgress,
  markPushCleanupPending,
  notePushSessionEnd,
  PUSH_CLEANUP_KEY,
  PUSH_LOCK_NAME,
  PUSH_OWNER_KEY,
  PUSH_SESSION_END_KEY,
  setPushGuardDrop,
  setPushOwner,
} from '@/lib/push-session';
import { installFakeWebLocks } from '@/lib/test-helpers/fake-web-locks';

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

  it.each([
    ['a logout cleanup pending', true],
    ['no cleanup pending', false],
  ])(
    'enable() reports failure and removes the subscription when the owner could not be stored, with %s',
    async (_case, cleanupPending) => {
      const { created } = setupBrowser({ existing: null });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      if (cleanupPending) markPushCleanupPending();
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
      // Unowned: recovery would remove it at the next page load, so it is not
      // reported as enabled, and it is not left live either.
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
      expect(created.unsubscribe).toHaveBeenCalled();
      await waitFor(() => expect(isPushCleanupPending()).toBe(false));
    }
  );

  it('enable() removes a first-time subscription when the lookup after the POST fails', async () => {
    const { created, pushManager } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    svc.subscribe.mockImplementation(async () => {
      pushManager.getSubscription.mockRejectedValueOnce(new Error('lookup failed'));
    });
    await act(async () => {
      await result.current.enable();
    });
    expect(svc.subscribe).toHaveBeenCalledTimes(1);
    expect(created.unsubscribe).toHaveBeenCalledTimes(1);
    expect(getPushOwner()).toBeNull();
    expect(result.current.status).toBe('unsubscribed');
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledTimes(1);
  });

  it('enable() keeps a reused subscription this user owns when the lookup after the POST fails', async () => {
    setPushOwner('u1');
    const existing = makeSub();
    const { pushManager } = setupBrowser({ existing });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(svc.subscribe).toHaveBeenCalled()); // rebind
    svc.subscribe.mockImplementation(async () => {
      pushManager.getSubscription.mockRejectedValue(new Error('lookup failed'));
    });
    await act(async () => {
      await result.current.enable();
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(existing.unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('u1');
  });

  it.each([
    ['while it is registering with the server', 'post'],
    // The session end finds no subscription yet and settles its own cleanup.
    ['before its subscription exists', 'subscribe'],
  ])(
    'enable() leaves no subscription behind when the session expires %s',
    async (_case, during) => {
      const { created, pushManager } = setupBrowser({ existing: null });
      // Like the browser: an unsubscribed subscription is no longer returned.
      created.unsubscribe.mockImplementation(async () => {
        pushManager.getSubscription.mockResolvedValue(null);
        return true;
      });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      // clearTokens -> endPushSession, with no explicit logout teardown.
      const expire = async () => {
        endPushSession();
        await new Promise((r) => setTimeout(r, 0));
      };
      if (during === 'post') {
        svc.subscribe.mockImplementation(expire);
      } else {
        const subscribe = pushManager.subscribe.getMockImplementation()!;
        pushManager.subscribe.mockImplementation(async () => {
          await expire();
          expect(isPushCleanupPending()).toBe(false);
          return subscribe();
        });
      }
      await act(async () => {
        await result.current.enable();
      });
      expect(svc.subscribe).toHaveBeenCalledTimes(1); // sent with the old token, and accepted
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(created.unsubscribe).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(isPushCleanupPending()).toBe(false));
    }
  );

  it('enable() does not roll back a subscription another tab of this user committed meanwhile', async () => {
    const { created } = setupBrowser({ existing: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
    // This tab made the subscription; another tab reused it, registered it
    // and recorded the owner while this tab's request was failing.
    svc.subscribe.mockImplementation(async () => {
      setPushOwner('u1', created.endpoint);
      throw new Error('nope');
    });
    await act(async () => {
      await result.current.enable();
    });
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(created.unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('u1');
  });

  describe('with the Web Locks API', () => {
    let locks: ReturnType<typeof installFakeWebLocks>;
    beforeEach(() => {
      locks = installFakeWebLocks();
    });
    afterEach(() => locks.uninstall());

    it('enable() records the owner and settles a pending cleanup under the push lock', async () => {
      setupBrowser({ existing: null });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      markPushCleanupPending();
      await act(async () => {
        await result.current.enable();
      });
      expect(locks.requested).toEqual([PUSH_LOCK_NAME]);
      expect(getPushOwner()).toBe('u1');
      expect(result.current.status).toBe('subscribed');
      expect(isPushCleanupPending()).toBe(false);
    });

    it('enable() cannot record its owner while another tab is in the critical section, and loses to the logout recorded meanwhile', async () => {
      const { created } = setupBrowser({ existing: null });
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('unsubscribed'));
      const release = await locks.hold(PUSH_LOCK_NAME);
      let enabling: Promise<void> = Promise.resolve();
      await act(async () => {
        enabling = result.current.enable();
        await new Promise((r) => setTimeout(r, 10));
      });
      // Registered with the server, waiting for the lock: nothing written yet.
      expect(svc.subscribe).toHaveBeenCalledTimes(1);
      expect(getPushOwner()).toBeNull();
      expect(toast.success).not.toHaveBeenCalled();

      // The other tab logs out, then leaves the critical section.
      localStorage.setItem(PUSH_SESSION_END_KEY, 'other-tab-logout');
      localStorage.setItem(PUSH_CLEANUP_KEY, '1');
      await act(async () => {
        release();
        await enabling;
      });
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledTimes(1);
      // The logout's cleanup was not erased, and is finished right away.
      await waitFor(() => expect(created.unsubscribe).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(isPushCleanupPending()).toBe(false));
    });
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

  it('disable() in a stale tab leaves the subscription and the record of the account that took over', async () => {
    setPushOwner('u1');
    const existing = makeSub();
    setupBrowser({ existing });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('subscribed'));
    // Another tab: the session ended, and user-b signed in and adopted the subscription.
    notePushSessionEnd();
    setPushOwner('user-b', existing.endpoint);
    await act(async () => {
      await result.current.disable();
    });
    expect(svc.unsubscribe).not.toHaveBeenCalled();
    expect(existing.unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('user-b');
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
