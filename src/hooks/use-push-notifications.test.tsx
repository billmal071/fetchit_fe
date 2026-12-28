import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot, type Root } from 'react-dom/client';
import { toast } from 'sonner';
import { usePushNotifications } from './use-push-notifications';
import { pushService } from '@/lib/push';
import {
  PUSH_OWNER_KEY,
  getPushOwner,
  isPushCleanupPending,
  recoverPushSubscription,
  setPushOwner,
} from '@/lib/push-session';
import {
  installFakePushBrowser,
  settle,
  storeSessionFor,
  type FakePushBrowser,
} from '@/test-utils/fake-push-browser';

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
const RETRY = 'Could not enable browser notifications. Please try again.';

/** Another tab: separate copies of the modules, same storage and browser. */
function otherTab() {
  let tab!: {
    clearTokens: () => void;
    recoverPushSubscription: (u: () => string | null) => Promise<void>;
  };
  jest.isolateModules(() => {
    const { clearTokens } = jest.requireActual('@/lib/api-client');
    const { recoverPushSubscription } = jest.requireActual('@/lib/push-session');
    tab = { clearTokens, recoverPushSubscription };
  });
  return tab;
}

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

let browser: FakePushBrowser;

/** Mount the hook for u1 and wait until it has inspected the browser. */
async function mountHook() {
  const view = renderHook(() => usePushNotifications(), { wrapper });
  await waitFor(() => expect(view.result.current.status).not.toBe('loading'));
  return view;
}

/** Start enable() and stop inside the backend POST; `finish` lets the POST answer. */
async function enableUntilPost(result: { current: ReturnType<typeof usePushNotifications> }) {
  let answer!: () => void;
  svc.subscribe.mockImplementation(() => new Promise<void>((resolve) => (answer = resolve)));
  let enabling!: Promise<void>;
  act(() => {
    enabling = result.current.enable();
  });
  await waitFor(() => expect(svc.subscribe).toHaveBeenCalledTimes(1));
  const registered = browser.current!;
  return {
    registered,
    finish: async () => {
      await act(async () => {
        answer();
        await enabling;
      });
    },
  };
}

const expectFailedEnable = (): void => {
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.error).toHaveBeenCalledWith(RETRY);
  expect(browser.current).toBeNull();
  expect(getPushOwner()).toBeNull();
};

describe('usePushNotifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    storeSessionFor('u1');
    browser = installFakePushBrowser();
    mockUser.data = { id: 'u1' };
    mockUser.isLoading = false;
    svc.subscribe.mockReset().mockResolvedValue(undefined);
    svc.unsubscribe.mockReset().mockResolvedValue(undefined);
    svc.getConfig.mockResolvedValue({ enabled: true, publicKey: 'AQID' });
  });
  afterEach(() => {
    jest.restoreAllMocks();
    browser.uninstall();
  });

  describe('an existing subscription', () => {
    it('is re-POSTed once so the server rebinds it', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const { result, rerender } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(svc.subscribe).toHaveBeenCalledTimes(1));
      expect(svc.subscribe.mock.calls[0][0].endpoint).toBe('https://push/e1');
      rerender();
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      expect(svc.subscribe).toHaveBeenCalledTimes(1);
    });

    it('swallows rebind errors', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      svc.subscribe.mockRejectedValue(new Error('boom'));
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(svc.subscribe).toHaveBeenCalled());
      expect(result.current.status).toBe('subscribed');
    });

    it('is not rebound when permission is not granted', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      browser.permission = 'default';
      const { result } = await mountHook();
      expect(result.current.status).toBe('subscribed');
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
      await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      expect(svc.subscribe).not.toHaveBeenCalled();
    });

    it('counts as this user’s when an older build wrote the marker as a bare id', async () => {
      await browser.subscribe();
      localStorage.setItem(PUSH_OWNER_KEY, 'u1');
      const { result } = await mountHook();
      expect(result.current.status).toBe('subscribed');
    });

    it.each([
      ['its marker names someone else', () => setPushOwner('other')],
      ['it has no marker', () => undefined],
      [
        'a removal is pending',
        () => {
          setPushOwner('u1');
          localStorage.setItem('push:cleanup', '1');
        },
      ],
      [
        'another account holds the session',
        () => {
          setPushOwner('u1');
          storeSessionFor('u2');
        },
      ],
    ])('is neither shown as subscribed nor rebound when %s', async (_n, arrange) => {
      await browser.subscribe();
      arrange();
      const { result } = await mountHook();
      expect(result.current.status).toBe('unsubscribed');
      await settle();
      expect(svc.subscribe).not.toHaveBeenCalled();
    });

    it('is not rebound when the session changes hands before the POST', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      // Config is still loading, so the rebind waits; the handover happens first.
      let config!: (value: unknown) => void;
      svc.getConfig.mockReturnValue(new Promise((resolve) => (config = resolve)));
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      storeSessionFor('u2');
      await act(async () => {
        config({ enabled: true, publicKey: 'AQID' });
        // The query notifies on a timer; give the rebind effect time to run.
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
      expect(svc.getConfig).toHaveBeenCalledTimes(1);
      expect(svc.subscribe).not.toHaveBeenCalled();
    });
  });

  it('is disabled-by-server when not subscribed and push is off', async () => {
    svc.getConfig.mockResolvedValue({ enabled: false, publicKey: null });
    const { result } = renderHook(() => usePushNotifications(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe('disabled-by-server'));
  });

  describe('enable()', () => {
    it('subscribes, and names the owner only once the POST succeeded and it has verified', async () => {
      const { result } = await mountHook();
      let ownerDuringPost: string | null = 'unset';
      // Once: the later once-per-mount rebind POSTs the same endpoint again.
      svc.subscribe.mockImplementationOnce(async () => {
        ownerDuringPost = getPushOwner();
      });
      await act(async () => {
        await result.current.enable();
      });
      // Another tab of this account must not see a registration that is not acknowledged yet.
      expect(ownerDuringPost).toBeNull();
      expect(svc.subscribe.mock.calls[0][0].endpoint).toBe(browser.current?.endpoint);
      expect(getPushOwner()).toBe('u1');
      expect(isPushCleanupPending()).toBe(false);
      expect(result.current.status).toBe('subscribed');
      expect(toast.success).toHaveBeenCalledTimes(1);
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('reuses a subscription this user already owns', async () => {
      const own = await browser.subscribe();
      setPushOwner('u1');
      const { result } = await mountHook();
      svc.subscribe.mockClear();
      await act(async () => {
        await result.current.enable();
      });
      expect(browser.current).toBe(own);
      expect(svc.subscribe.mock.calls[0][0].endpoint).toBe(own.endpoint);
      expect(result.current.status).toBe('subscribed');
    });

    it.each([
      ['owned by someone else', () => setPushOwner('other')],
      ['with no recorded owner', () => undefined],
    ])('never adopts a subscription %s: it is removed and a new one made', async (_n, arrange) => {
      const foreign = await browser.subscribe();
      arrange();
      const { result } = await mountHook();
      await act(async () => {
        await result.current.enable();
      });
      expect(browser.unsubscribes).toBe(1);
      expect(browser.current).not.toBe(foreign);
      expect(svc.subscribe.mock.calls[0][0].endpoint).toBe(browser.current?.endpoint);
      expect(svc.subscribe.mock.calls[0][0].endpoint).not.toBe(foreign.endpoint);
      expect(getPushOwner()).toBe('u1');
      expect(result.current.status).toBe('subscribed');
    });

    it('finishes a pending removal first, and fails when it cannot', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      localStorage.setItem('push:cleanup', '1');
      browser.failUnsubscribe = true;
      const { result } = await mountHook();
      await act(async () => {
        await result.current.enable();
      });
      expect(svc.subscribe).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith(RETRY);
      expect(result.current.status).toBe('unsubscribed');
      expect(isPushCleanupPending()).toBe(true);
    });

    it('removes the subscription and reports the error when the POST fails', async () => {
      const { result } = await mountHook();
      svc.subscribe.mockRejectedValue(new Error('server down'));
      await act(async () => {
        await result.current.enable();
      });
      expect(toast.error).toHaveBeenCalledWith('server down');
      expect(toast.success).not.toHaveBeenCalled();
      expect(browser.current).toBeNull();
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
    });

    it('also removes a reused subscription when the POST fails', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      svc.subscribe.mockRejectedValue(new Error('server down'));
      const { result } = await mountHook();
      await act(async () => {
        await result.current.enable();
      });
      expect(browser.current).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
    });

    it('fails and removes the subscription when the owner marker cannot be written', async () => {
      const { result } = await mountHook();
      const setItem = Storage.prototype.setItem;
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k, v) {
        if (k === PUSH_OWNER_KEY) throw new Error('quota');
        setItem.call(this, k, v);
      });
      await act(async () => {
        await result.current.enable();
      });
      expectFailedEnable();
      expect(result.current.status).toBe('unsubscribed');
    });

    it('fails without registering anything when the session is no longer this user’s', async () => {
      const { result } = await mountHook();
      storeSessionFor('u2'); // another account signed in elsewhere; this tab is stale
      await act(async () => {
        await result.current.enable();
      });
      expect(svc.subscribe).not.toHaveBeenCalled();
      expectFailedEnable();
    });

    describe('verify-after-write: while the POST was in flight', () => {
      it.each([
        ['another account took the session', () => storeSessionFor('u2')],
        [
          'the session ended',
          () => {
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
          },
        ],
        ['the browser subscription was removed', () => (browser.current = null)],
      ])('%s: the enable fails and nothing is left behind', async (_n, interfere) => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);
        await interfere();
        await finish();
        expectFailedEnable();
        expect(isPushCleanupPending()).toBe(false);
        expect(result.current.status).toBe('unsubscribed');
      });

      it('a removal was flagged: the enable fails, its subscription goes, and the flag is not its to clear', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);
        localStorage.setItem('push:cleanup', 'session-end');
        await finish();
        expectFailedEnable();
        expect(localStorage.getItem('push:cleanup')).toBe('session-end');
        expect(result.current.status).toBe('unsubscribed');
      });

      it('another tab enabled a new subscription: the failed enable leaves that one, and its owner, alone', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);
        // A recovery elsewhere removed this attempt's subscription, and a
        // second tab then enabled its own and was told it succeeded.
        browser.current = null;
        const theirs = await browser.subscribe();
        setPushOwner('u1');
        await finish();
        expect(toast.success).not.toHaveBeenCalled();
        expect(toast.error).toHaveBeenCalledWith(RETRY);
        expect(browser.current).toBe(theirs);
        expect(browser.unsubscribes).toBe(0);
        expect(getPushOwner()).toBe('u1');
        expect(isPushCleanupPending()).toBe(false);
      });

      it('flags a removal when the failed enable cannot even look for its subscription', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);
        storeSessionFor('u2');
        browser.failLookup = true;
        await finish();
        expect(toast.success).not.toHaveBeenCalled();
        expect(browser.current).not.toBeNull();
        expect(isPushCleanupPending()).toBe(true);
      });

      it('keeps the removal flagged when the failed enable cannot remove its subscription', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);
        storeSessionFor('u2');
        browser.failUnsubscribe = true;
        await finish();
        expect(toast.success).not.toHaveBeenCalled();
        expect(result.current.status).toBe('unsubscribed');
        expect(isPushCleanupPending()).toBe(true);
      });
    });

    describe('two tabs', () => {
      it('logout in tab A while tab B is mid-enable: B ends not subscribed and nothing is left', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);

        otherTab().clearTokens(); // tab A: the session ends
        await settle();
        await finish();

        expectFailedEnable();
        expect(result.current.status).toBe('unsubscribed');
        expect(isPushCleanupPending()).toBe(false);
      });

      it('logout in tab A that the browser refuses, while tab B is mid-enable: the next load removes it', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);

        browser.failUnsubscribe = true;
        otherTab().clearTokens();
        await settle();
        await finish();

        // B did not report success, and the outgoing account's subscription is flagged.
        expect(toast.success).not.toHaveBeenCalled();
        expect(result.current.status).toBe('unsubscribed');
        expect(browser.current).not.toBeNull();
        expect(isPushCleanupPending()).toBe(true);

        // Next page load, next account.
        browser.failUnsubscribe = false;
        storeSessionFor('u2');
        await otherTab().recoverPushSubscription(() => 'u2');
        expect(browser.current).toBeNull();
        expect(isPushCleanupPending()).toBe(false);
      });

      it('a recovery in tab A during tab B’s POST removes the not yet owned subscription: B’s enable fails', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);

        await otherTab().recoverPushSubscription(() => 'u1');
        await finish();

        expectFailedEnable();
        expect(result.current.status).toBe('unsubscribed');
      });

      it('a session end the browser refused is retried by the enabling tab itself while its POST hangs', async () => {
        const { result } = await mountHook();
        const { finish } = await enableUntilPost(result);

        browser.failUnsubscribe = true;
        otherTab().clearTokens();
        await settle();
        expect(browser.current).not.toBeNull();
        expect(isPushCleanupPending()).toBe(true);

        // The POST has still not answered; this tab becomes visible again.
        browser.failUnsubscribe = false;
        await act(async () => {
          await recoverPushSubscription(() => null);
        });
        expect(browser.current).toBeNull();
        expect(isPushCleanupPending()).toBe(false);

        await finish();
        expectFailedEnable();
        expect(result.current.status).toBe('unsubscribed');
        expect(isPushCleanupPending()).toBe(false);
      });

      it('a recovery in the enabling tab itself during the POST (a token refresh) is held back', async () => {
        const { result } = await mountHook();
        const { registered, finish } = await enableUntilPost(result);

        await recoverPushSubscription(() => 'u1');
        expect(browser.current).toBe(registered);
        await finish();

        expect(browser.current).toBe(registered);
        expect(getPushOwner()).toBe('u1');
        expect(result.current.status).toBe('subscribed');

        // Only while the enable runs: afterwards this tab recovers as usual.
        storeSessionFor('u2');
        await act(async () => {
          await recoverPushSubscription(() => 'u2');
        });
        expect(browser.current).toBeNull();
      });
    });

    it('does not subscribe when the user is unknown', async () => {
      mockUser.data = undefined;
      const { result } = await mountHook();
      await act(async () => {
        await result.current.enable();
      });
      expect(browser.current).toBeNull();
      expect(svc.subscribe).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalled();
    });

    it('does not subscribe when permission is refused', async () => {
      browser.permission = 'denied';
      const { result } = await mountHook();
      await act(async () => {
        await result.current.enable();
      });
      expect(browser.current).toBeNull();
      expect(result.current.status).toBe('denied');
    });
  });

  describe('disable()', () => {
    it('tells the server, removes the subscription and clears the owner', async () => {
      const own = await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      await act(async () => {
        await result.current.disable();
      });
      expect(svc.unsubscribe).toHaveBeenCalledWith(own.endpoint);
      expect(browser.current).toBeNull();
      expect(getPushOwner()).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
    });

    it('removes the browser subscription even when the server DELETE fails', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      svc.unsubscribe.mockRejectedValue(new Error('server down'));
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      await act(async () => {
        await result.current.disable();
      });
      expect(browser.current).toBeNull();
      expect(getPushOwner()).toBeNull();
      expect(isPushCleanupPending()).toBe(false);
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.error).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
    });

    it('does not wait for the server DELETE before removing the browser subscription', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      let answer!: () => void;
      svc.unsubscribe.mockImplementation(() => new Promise<void>((resolve) => (answer = resolve)));
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      let disabling!: Promise<void>;
      act(() => {
        disabling = result.current.disable();
      });
      await waitFor(() => expect(browser.current).toBeNull());
      await act(async () => {
        answer();
        await disabling;
      });
      expect(result.current.status).toBe('unsubscribed');
    });

    it('does not keep the switch busy, or wait to report, while the server DELETE hangs', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      svc.unsubscribe.mockImplementation(() => new Promise<void>(() => undefined)); // never answers
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      act(() => {
        void result.current.disable();
      });
      await waitFor(() =>
        expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off')
      );
      await waitFor(() => expect(result.current.busy).toBe(false));
      expect(result.current.status).toBe('unsubscribed');
      expect(browser.current).toBeNull();
    });

    it('with no subscription to look at, keeps a subscription enabled just after the lookup, and its marker', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      // Gone by the time of the click, with the switch still showing on; then
      // another tab of this user enables a new one right after this click's lookup.
      browser.current = null;
      const getRegistration = navigator.serviceWorker.getRegistration.bind(navigator.serviceWorker);
      let theirs: unknown;
      jest.spyOn(navigator.serviceWorker, 'getRegistration').mockImplementation(async (...args) => {
        const registration = await getRegistration(...args);
        return {
          ...registration,
          pushManager: {
            getSubscription: async () => {
              const found = await registration!.pushManager.getSubscription();
              if (!theirs) {
                theirs = await browser.subscribe();
                setPushOwner('u1');
              }
              return found;
            },
          },
        } as unknown as ServiceWorkerRegistration;
      });
      await act(async () => {
        await result.current.disable();
      });
      expect(browser.current).toBe(theirs);
      expect(browser.unsubscribes).toBe(0);
      expect(svc.unsubscribe).not.toHaveBeenCalled();
      // The marker stays: it may be the one that enable just committed.
      expect(getPushOwner()).toBe('u1');
      expect(isPushCleanupPending()).toBe(false);
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
    });

    it('leaves alone a replacement that appeared after it looked: it removes only the endpoint it saw', async () => {
      const old = await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      // Between this click's lookup and its removal, the old subscription is
      // cleaned up elsewhere and a successor enables a new one.
      const lookupsBefore = browser.lookups;
      const getRegistration = navigator.serviceWorker.getRegistration.bind(navigator.serviceWorker);
      let replacement: unknown;
      jest.spyOn(navigator.serviceWorker, 'getRegistration').mockImplementation(async (...args) => {
        if (browser.lookups === lookupsBefore + 1 && !replacement) {
          replacement = await browser.subscribe();
          storeSessionFor('u2');
          setPushOwner('u2');
        }
        return getRegistration(...args);
      });
      await act(async () => {
        await result.current.disable();
      });
      expect(svc.unsubscribe).toHaveBeenCalledWith(old.endpoint);
      expect(browser.current).toBe(replacement);
      expect(browser.unsubscribes).toBe(0);
      expect(getPushOwner()).toBe('u2');
      expect(isPushCleanupPending()).toBe(false);
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
    });

    it('with no subscription in the browser, clears a stale owner marker naming this user', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      // The browser dropped the subscription on its own; the marker stayed.
      browser.current = null;
      await act(async () => {
        await result.current.disable();
      });
      expect(getPushOwner()).toBeNull();
      expect(isPushCleanupPending()).toBe(false);
      expect(svc.unsubscribe).not.toHaveBeenCalled();
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
      // A new endpoint appearing now (an enable in another tab, before its POST
      // is answered) is not shown as on anywhere: nothing names an owner for it.
      await browser.subscribe();
      const fresh = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(fresh.result.current.status).toBe('unsubscribed'));
    });

    it('with no subscription in the browser, leaves a marker naming someone else', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      browser.current = null;
      setPushOwner('u2');
      await act(async () => {
        await result.current.disable();
      });
      expect(getPushOwner()).toBe('u2');
    });

    it.each([
      ['the owner marker names another account', () => setPushOwner('u2'), 'u2'],
      [
        'another account signed in from another tab and owns it',
        () => {
          storeSessionFor('u2');
          setPushOwner('u2');
        },
        'u2',
      ],
      ['nobody is named as its owner yet', () => localStorage.removeItem(PUSH_OWNER_KEY), null],
    ])(
      'does nothing to the browser or the server when %s: it only stops showing as on',
      async (_case, handOver, owner) => {
        await browser.subscribe();
        setPushOwner('u1');
        const { result } = renderHook(() => usePushNotifications(), { wrapper });
        await waitFor(() => expect(result.current.status).toBe('subscribed'));
        // This tab still shows u1's switch as on (same-window storage writes
        // fire no event); meanwhile the endpoint in the browser is a successor's.
        const theirs = await browser.subscribe();
        handOver();
        await act(async () => {
          await result.current.disable();
        });
        expect(svc.unsubscribe).not.toHaveBeenCalled();
        expect(browser.current).toBe(theirs);
        expect(browser.unsubscribes).toBe(0);
        expect(getPushOwner()).toBe(owner);
        expect(isPushCleanupPending()).toBe(false);
        expect(result.current.status).toBe('unsubscribed');
        expect(result.current.busy).toBe(false);
        expect(toast.success).not.toHaveBeenCalled();
        expect(toast.error).not.toHaveBeenCalled();
      }
    );

    const failTurnOff = async () => {
      const own = await browser.subscribe();
      setPushOwner('u1');
      const view = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(view.result.current.status).toBe('subscribed'));
      browser.failUnsubscribe = true;
      await act(async () => {
        await view.result.current.disable();
      });
      browser.failUnsubscribe = false;
      return { own, result: view.result };
    };

    it('can be retried after the browser refused: the second click removes it', async () => {
      const { own, result } = await failTurnOff();
      expect(browser.current).toBe(own);
      await act(async () => {
        await result.current.disable();
      });
      expect(browser.current).toBeNull();
      expect(svc.unsubscribe).toHaveBeenCalledTimes(2);
      expect(result.current.status).toBe('unsubscribed');
      expect(toast.success).toHaveBeenCalledWith('Browser notifications turned off');
    });

    it('does not retry on an endpoint other than the one that failed', async () => {
      const { result } = await failTurnOff();
      const theirs = await browser.subscribe();
      await act(async () => {
        await result.current.disable();
      });
      expect(browser.current).toBe(theirs);
      expect(svc.unsubscribe).toHaveBeenCalledTimes(1);
    });

    it('reports a failure and keeps the removal flagged when the browser refuses', async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const { result } = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(result.current.status).toBe('subscribed'));
      browser.failUnsubscribe = true;
      await act(async () => {
        await result.current.disable();
      });
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith('Could not turn off browser notifications.');
      expect(isPushCleanupPending()).toBe(true);
    });
  });

  describe('a removal made elsewhere while the switch is mounted', () => {
    const mountSubscribed = async () => {
      await browser.subscribe();
      setPushOwner('u1');
      const view = renderHook(() => usePushNotifications(), { wrapper });
      await waitFor(() => expect(view.result.current.status).toBe('subscribed'));
      return view;
    };

    it('turns the switch off when this tab’s recovery removes the subscription', async () => {
      const { result } = await mountSubscribed();
      // A removal that was flagged and not finished; the next visibility check finishes it.
      localStorage.setItem('push:cleanup', '1');
      await act(async () => {
        await recoverPushSubscription(() => 'u1');
        await settle();
      });
      expect(browser.current).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
    });

    it('keeps the switch on when recovery keeps the subscription', async () => {
      const { result } = await mountSubscribed();
      await act(async () => {
        await recoverPushSubscription(() => 'u1');
        // an unrelated removal notice must not flip a subscription that is still ours
        window.dispatchEvent(new StorageEvent('storage', { key: PUSH_OWNER_KEY }));
        await settle();
      });
      expect(browser.current).not.toBeNull();
      expect(result.current.status).toBe('subscribed');
    });

    it('turns the switch off when another tab removes the subscription', async () => {
      const { result } = await mountSubscribed();
      await act(async () => {
        await otherTab().recoverPushSubscription(() => null); // nobody signed in, as that tab sees it
        window.dispatchEvent(new StorageEvent('storage', { key: PUSH_OWNER_KEY }));
        await settle();
      });
      expect(browser.current).toBeNull();
      expect(result.current.status).toBe('unsubscribed');
    });
  });

  it('hydrates without a mismatch: server renders unsupported, then updates after mount', async () => {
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
