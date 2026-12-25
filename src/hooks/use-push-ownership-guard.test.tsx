import { renderHook, waitFor } from '@testing-library/react';
import { usePushOwnershipGuard } from './use-push-ownership-guard';
import {
  PUSH_ENABLING_KEY,
  beginPushEnable,
  endPushEnable,
  getPushOwner,
  notePushSessionEnd,
  setPushOwner,
} from '@/lib/push-session';

const mockUser: { data: { id: string } | undefined } = { data: { id: 'b' } };
jest.mock('@/hooks/use-user', () => ({ useCurrentUser: () => mockUser }));

function setupBrowser(opts: { subscribed: boolean; permission?: string }) {
  const unsubscribe = jest.fn().mockResolvedValue(true);
  const getSubscription = jest.fn().mockResolvedValue(opts.subscribed ? { unsubscribe } : null);
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration: jest.fn().mockResolvedValue({ pushManager: { getSubscription } }) },
    configurable: true,
  });
  (window as unknown as Record<string, unknown>).PushManager = class {};
  (window as unknown as Record<string, unknown>).Notification = Object.assign(class {}, {
    permission: opts.permission ?? 'granted',
  });
  return { unsubscribe, getSubscription };
}

describe('usePushOwnershipGuard', () => {
  beforeEach(() => {
    localStorage.clear();
    mockUser.data = { id: 'b' };
  });
  afterEach(() => {
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    delete (window as unknown as Record<string, unknown>).PushManager;
    delete (window as unknown as Record<string, unknown>).Notification;
  });

  it('drops a subscription owned by another user', async () => {
    setPushOwner('a');
    const { unsubscribe } = setupBrowser({ subscribed: true });
    renderHook(() => usePushOwnershipGuard());
    await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getPushOwner()).toBeNull());
  });

  it('drops a subscription with no recorded owner', async () => {
    const { unsubscribe } = setupBrowser({ subscribed: true });
    renderHook(() => usePushOwnershipGuard());
    await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
  });

  it('keeps a subscription owned by the current user', async () => {
    setPushOwner('b');
    const { unsubscribe, getSubscription } = setupBrowser({ subscribed: true });
    renderHook(() => usePushOwnershipGuard());
    await waitFor(() => expect(getSubscription).toHaveBeenCalled());
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('b');
  });

  it("keeps a subscription that a session later than this tab's adopted", async () => {
    // This tab still shows user b; the session has since ended and user c
    // signed in and enabled push in another tab.
    const { unsubscribe, getSubscription } = setupBrowser({ subscribed: true });
    let adopt!: () => void;
    getSubscription.mockReturnValue(
      new Promise((resolve) => {
        adopt = () => {
          notePushSessionEnd();
          setPushOwner('c');
          resolve({ unsubscribe });
        };
      })
    );
    renderHook(() => usePushOwnershipGuard());
    await waitFor(() => expect(getSubscription).toHaveBeenCalled());
    adopt();
    await new Promise((r) => setTimeout(r, 0));
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('c');
  });

  it('does nothing without a subscription', async () => {
    setPushOwner('a');
    const { getSubscription } = setupBrowser({ subscribed: false });
    renderHook(() => usePushOwnershipGuard());
    await waitFor(() => expect(getSubscription).toHaveBeenCalled());
    expect(getPushOwner()).toBe('a');
  });

  it('does nothing before the user is known or without granted permission', async () => {
    mockUser.data = undefined;
    const first = setupBrowser({ subscribed: true });
    renderHook(() => usePushOwnershipGuard());
    mockUser.data = { id: 'b' };
    const second = setupBrowser({ subscribed: true, permission: 'default' });
    renderHook(() => usePushOwnershipGuard());
    await new Promise((r) => setTimeout(r, 10));
    expect(first.getSubscription).not.toHaveBeenCalled();
    expect(second.getSubscription).not.toHaveBeenCalled();
  });

  it('swallows errors', async () => {
    setupBrowser({ subscribed: true });
    (navigator.serviceWorker.getRegistration as jest.Mock).mockRejectedValue(new Error('x'));
    expect(() => renderHook(() => usePushOwnershipGuard())).not.toThrow();
    await new Promise((r) => setTimeout(r, 10));
  });

  describe('when the user turns push on while the check is still running', () => {
    /** getSubscription that stays pending until released, like a slow browser. */
    function setupSlowBrowser() {
      const unsubscribe = jest.fn().mockResolvedValue(true);
      let release: (value: unknown) => void = () => {};
      const getSubscription = jest.fn().mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        })
      );
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          getRegistration: jest.fn().mockResolvedValue({ pushManager: { getSubscription } }),
        },
        configurable: true,
      });
      (window as unknown as Record<string, unknown>).PushManager = class {};
      (window as unknown as Record<string, unknown>).Notification = Object.assign(class {}, {
        permission: 'granted',
      });
      return { unsubscribe, getSubscription, release: () => release({ unsubscribe }) };
    }

    afterEach(() => endPushEnable());

    it('leaves the subscription alone while enable() is in flight', async () => {
      const { unsubscribe, getSubscription, release } = setupSlowBrowser();
      renderHook(() => usePushOwnershipGuard());
      await waitFor(() => expect(getSubscription).toHaveBeenCalled());

      beginPushEnable('b'); // the user clicked the toggle; the owner is not recorded yet
      release();
      await new Promise((r) => setTimeout(r, 10));

      expect(unsubscribe).not.toHaveBeenCalled();
    });

    it('leaves the subscription alone once enable() has recorded the owner', async () => {
      const { unsubscribe, getSubscription, release } = setupSlowBrowser();
      renderHook(() => usePushOwnershipGuard());
      await waitFor(() => expect(getSubscription).toHaveBeenCalled());

      setPushOwner('b'); // enable() finished while the check was pending
      release();
      await new Promise((r) => setTimeout(r, 10));

      expect(unsubscribe).not.toHaveBeenCalled();
      expect(getPushOwner()).toBe('b');
    });

    it('leaves the subscription alone while another tab holds a fresh enable lease', async () => {
      const { unsubscribe, getSubscription, release } = setupSlowBrowser();
      renderHook(() => usePushOwnershipGuard());
      await waitFor(() => expect(getSubscription).toHaveBeenCalled());

      localStorage.setItem(PUSH_ENABLING_KEY, `b:${Date.now()}`); // written by another tab
      release();
      await new Promise((r) => setTimeout(r, 10));

      expect(unsubscribe).not.toHaveBeenCalled();
    });

    it('ignores an expired enable lease', async () => {
      localStorage.setItem(PUSH_ENABLING_KEY, `b:${Date.now() - 10 * 60 * 1000}`);
      const { unsubscribe, getSubscription, release } = setupSlowBrowser();
      renderHook(() => usePushOwnershipGuard());
      await waitFor(() => expect(getSubscription).toHaveBeenCalled());
      release();
      await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
    });

    it('still drops a foreign subscription when nobody enabled push', async () => {
      setPushOwner('a');
      const { unsubscribe, getSubscription, release } = setupSlowBrowser();
      renderHook(() => usePushOwnershipGuard());
      await waitFor(() => expect(getSubscription).toHaveBeenCalled());

      release();

      await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(getPushOwner()).toBeNull());
    });
  });
});
