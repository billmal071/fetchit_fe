import {
  PUSH_ENABLING_KEY,
  beginPushEnable,
  endPushEnable,
  isPushEnableInProgress,
  PUSH_OWNER_KEY,
  clearPushOwner,
  dropBrowserPushSubscription,
  endPushSession,
  finishPendingPushCleanup,
  isPushEndpointClaimed,
  markPushCleanupPending,
  PUSH_CLEANUP_KEY,
  getPushOwner,
  setPushOwner,
} from './push-session';

function setupBrowser(opts: { rejectRegistration?: boolean } = {}) {
  const unsubscribe = jest.fn().mockResolvedValue(true);
  const getRegistration = opts.rejectRegistration
    ? jest.fn().mockRejectedValue(new Error('boom'))
    : jest.fn().mockResolvedValue({
        pushManager: { getSubscription: jest.fn().mockResolvedValue({ unsubscribe }) },
      });
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration },
    configurable: true,
  });
  (window as unknown as Record<string, unknown>).PushManager = class {};
  (window as unknown as Record<string, unknown>).Notification = class {};
  return { unsubscribe, getRegistration };
}

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
  delete (navigator as unknown as Record<string, unknown>).serviceWorker;
  delete (window as unknown as Record<string, unknown>).PushManager;
  delete (window as unknown as Record<string, unknown>).Notification;
});

describe('push owner helpers', () => {
  it('round-trips the owner', () => {
    expect(getPushOwner()).toBeNull();
    setPushOwner('u1');
    expect(localStorage.getItem(PUSH_OWNER_KEY)).toBe('u1');
    expect(getPushOwner()).toBe('u1');
    clearPushOwner();
    expect(getPushOwner()).toBeNull();
  });

  it('never throws when localStorage throws', () => {
    const boom = () => {
      throw new Error('denied');
    };
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(boom);
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(boom);
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(boom);
    expect(getPushOwner()).toBeNull();
    expect(() => setPushOwner('u1')).not.toThrow();
    expect(() => clearPushOwner()).not.toThrow();
    expect(() => endPushSession()).not.toThrow();
  });
});

describe('dropBrowserPushSubscription', () => {
  it('unsubscribes the browser subscription', async () => {
    const { unsubscribe, getRegistration } = setupBrowser();
    await dropBrowserPushSubscription();
    expect(getRegistration).toHaveBeenCalledWith('/sw.js');
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('never throws when getRegistration rejects', async () => {
    setupBrowser({ rejectRegistration: true });
    await expect(dropBrowserPushSubscription()).resolves.toBeUndefined();
  });

  it('is a no-op when push is unsupported', async () => {
    await expect(dropBrowserPushSubscription()).resolves.toBeUndefined();
  });
});

describe('endPushSession', () => {
  it('drops the subscription and clears the owner without blocking', async () => {
    const { unsubscribe } = setupBrowser();
    setPushOwner('u1');
    expect(endPushSession()).toBeUndefined();
    expect(getPushOwner()).toBeNull();
    await new Promise((r) => setTimeout(r, 0));
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('does not throw when the browser rejects', () => {
    setupBrowser({ rejectRegistration: true });
    expect(() => endPushSession()).not.toThrow();
  });
});

describe('push enable lease ownership', () => {
  it('does not clear another tab lease when this tab ends', () => {
    beginPushEnable('u1');
    // another tab overwrites the shared lease with its own token
    localStorage.setItem(PUSH_ENABLING_KEY, `u1:${Date.now()}:other-tab`);
    endPushEnable();
    expect(localStorage.getItem(PUSH_ENABLING_KEY)).toMatch(/other-tab$/);
  });

  it('clears its own lease on end', () => {
    beginPushEnable('u1');
    endPushEnable();
    expect(localStorage.getItem(PUSH_ENABLING_KEY)).toBeNull();
  });

  it('still reads legacy two-part and new three-part leases', () => {
    localStorage.setItem(PUSH_ENABLING_KEY, `u1:${Date.now()}`);
    expect(isPushEnableInProgress('u1')).toBe(true);
    localStorage.setItem(PUSH_ENABLING_KEY, `u1:${Date.now()}:tok`);
    expect(isPushEnableInProgress('u1')).toBe(true);
    expect(isPushEnableInProgress('u2')).toBe(false);
    localStorage.setItem(PUSH_ENABLING_KEY, `u1:${Date.now() - 10 * 60 * 1000}:tok`);
    expect(isPushEnableInProgress('u1')).toBe(false);
  });
});

describe('isPushEndpointClaimed', () => {
  afterEach(() => endPushEnable());

  it('is true for a recorded owner or an enable in flight in any tab, and false otherwise', () => {
    expect(isPushEndpointClaimed()).toBe(false);
    setPushOwner('user-b');
    expect(isPushEndpointClaimed()).toBe(true);
    clearPushOwner();

    beginPushEnable('user-b');
    expect(isPushEndpointClaimed()).toBe(true);
    endPushEnable();
    expect(isPushEndpointClaimed()).toBe(false);

    // Another tab's lease, then one from a tab that died mid-enable.
    localStorage.setItem(PUSH_ENABLING_KEY, `user-b:${Date.now()}:tother1`);
    expect(isPushEndpointClaimed()).toBe(true);
    localStorage.setItem(PUSH_ENABLING_KEY, `user-b:${Date.now() - 10 * 60 * 1000}:tother1`);
    expect(isPushEndpointClaimed()).toBe(false);
  });
});

describe('finishPendingPushCleanup', () => {
  it('does nothing without the flag', async () => {
    const { unsubscribe, getRegistration } = setupBrowser();
    await finishPendingPushCleanup();
    expect(getRegistration).not.toHaveBeenCalled();
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it('drops the subscription a logout left bound and clears the flag', async () => {
    const { unsubscribe } = setupBrowser();
    markPushCleanupPending();
    await finishPendingPushCleanup();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('leaves a subscription the next account adopted, and clears the flag', async () => {
    const { unsubscribe } = setupBrowser();
    markPushCleanupPending();
    setPushOwner('user-b');
    await finishPendingPushCleanup();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(getPushOwner()).toBe('user-b');
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('keeps the flag and does not throw when the browser lookup fails', async () => {
    setupBrowser({ rejectRegistration: true });
    markPushCleanupPending();
    await expect(finishPendingPushCleanup()).resolves.toBeUndefined();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
  });
});
