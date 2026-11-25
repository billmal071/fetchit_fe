import {
  PUSH_OWNER_KEY,
  clearPushOwner,
  dropBrowserPushSubscription,
  endPushSession,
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
