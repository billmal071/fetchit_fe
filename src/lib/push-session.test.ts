import {
  PUSH_ENABLING_KEY,
  beginPushEnable,
  endPushEnable,
  isPushEnableInProgress,
  PUSH_OWNER_KEY,
  clearPushOwner,
  commitPushEnable,
  endPushSession,
  finishPendingPushCleanup,
  isPushEndpointClaimed,
  markPushCleanupPending,
  PUSH_CLEANUP_KEY,
  PUSH_LOCK_NAME,
  getPushOwner,
  getPushSessionMark,
  notePushSessionEnd,
  PUSH_SESSION_END_KEY,
  setPushOwner,
  withPushLock,
} from './push-session';
import { installFakeWebLocks, type FakeWebLocks } from './test-helpers/fake-web-locks';

/** A separate copy of the module: another tab's in-memory state over the same storage. */
async function openTab(): Promise<typeof import('./push-session')> {
  let tab!: typeof import('./push-session');
  await jest.isolateModulesAsync(async () => {
    tab = await import('./push-session');
  });
  return tab;
}

/** The per-tab lease keys in storage (not the shared slot of older builds). */
function tabLeaseKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key?.startsWith(`${PUSH_ENABLING_KEY}:`)) keys.push(key);
  }
  return keys;
}

/** When this tab last stamped its lease. */
function ownLeaseStamp(userId = 'u1'): number {
  const lease = tabLeaseKeys()
    .map((key) => localStorage.getItem(key) ?? '')
    .find((value) => value.startsWith(`${userId}:`));
  return Number(lease?.split(':')[1]);
}

/** Let queued promise work (lock grants, lookups) run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** What a logout in another tab leaves in shared storage, in the order it writes. */
function logoutInAnotherTab() {
  localStorage.setItem(PUSH_SESSION_END_KEY, `other-tab-${Math.random()}`);
  localStorage.setItem(PUSH_CLEANUP_KEY, '1');
  localStorage.removeItem(PUSH_OWNER_KEY);
}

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
    expect(tabLeaseKeys()).toHaveLength(1);
    endPushEnable();
    expect(tabLeaseKeys()).toHaveLength(0);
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

describe('push enable lease renewal', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    endPushEnable();
    jest.useRealTimers();
  });

  it('stays live for as long as the enable is in flight, and stops when it ends', () => {
    beginPushEnable('u1');
    // Far past the two-minute lease, e.g. a permission prompt left open.
    jest.advanceTimersByTime(10 * 60 * 1000);
    expect(isPushEnableInProgress('u1')).toBe(true);
    expect(Date.now() - ownLeaseStamp()).toBeLessThan(60 * 1000);

    endPushEnable();
    expect(tabLeaseKeys()).toHaveLength(0);
    jest.advanceTimersByTime(10 * 60 * 1000);
    expect(tabLeaseKeys()).toHaveLength(0);
  });

  it('stops renewing after the cap, so a stalled enable cannot hold off recovery for good', () => {
    beginPushEnable('u1');
    jest.advanceTimersByTime(14 * 60 * 1000);
    expect(isPushEnableInProgress('u1')).toBe(true);
    // Past the cap plus one full lease: no other tab sees it any more.
    jest.advanceTimersByTime(4 * 60 * 1000);
    expect(Date.now() - ownLeaseStamp()).toBeGreaterThanOrEqual(2 * 60 * 1000);
    endPushEnable();
    expect(isPushEnableInProgress('u1')).toBe(false);
  });

  it('keeps showing a tab that is still enabling after a second tab started and ended its own enable', async () => {
    const [tabA, tabB, observer] = [await openTab(), await openTab(), await openTab()];
    tabA.beginPushEnable('u1');
    tabB.beginPushEnable('u1');
    tabB.endPushEnable(); // it failed before tab A's next renewal
    expect(observer.isPushEnableInProgress('u1')).toBe(true);
    expect(observer.isPushEndpointClaimed()).toBe(true);
    tabA.endPushEnable();
    expect(observer.isPushEndpointClaimed()).toBe(false);
  });

  it('renewing never replaces the lease of a tab that started enabling during the renewal', async () => {
    const [tabA, tabB, observer] = [await openTab(), await openTab(), await openTab()];
    tabA.beginPushEnable('u1');
    // Tab B writes its lease right after tab A's renewal last looked at storage.
    const realGetItem = Storage.prototype.getItem;
    let tabBStarted = false;
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(function (
      this: Storage,
      key: string
    ) {
      const value = realGetItem.call(this, key);
      if (!tabBStarted && key.startsWith(PUSH_ENABLING_KEY)) {
        tabBStarted = true;
        tabB.beginPushEnable('u1');
      }
      return value;
    });
    jest.advanceTimersByTime(30 * 1000); // tab A renews
    getItem.mockRestore();
    if (!tabBStarted) tabB.beginPushEnable('u1'); // a renewal that reads nothing has no such moment

    tabA.endPushEnable();
    expect(observer.isPushEnableInProgress('u1')).toBe(true);
    expect(observer.isPushEndpointClaimed()).toBe(true);
    tabB.endPushEnable();
    expect(observer.isPushEndpointClaimed()).toBe(false);
  });

  it('leaves no lease behind when the enable ends after a renewal write failed', () => {
    beginPushEnable('u1');
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    jest.advanceTimersByTime(30 * 1000); // the renewal's write throws
    setItem.mockRestore();
    endPushEnable();
    expect(tabLeaseKeys()).toHaveLength(0);
    expect(isPushEndpointClaimed()).toBe(false);
  });

  it('removes leases of tabs that died long ago, and keeps any that could still be renewed', () => {
    const dead = `${PUSH_ENABLING_KEY}:tdead01`;
    const slow = `${PUSH_ENABLING_KEY}:tslow01`;
    localStorage.setItem(dead, `u9:${Date.now() - 20 * 60 * 1000}`);
    localStorage.setItem(slow, `u8:${Date.now() - 5 * 60 * 1000}`);
    beginPushEnable('u1');
    expect(localStorage.getItem(dead)).toBeNull();
    expect(localStorage.getItem(slow)).not.toBeNull();
  });
});

describe('setPushOwner', () => {
  it('reports whether the owner was stored', () => {
    expect(setPushOwner('u1')).toBe(true);
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(setPushOwner('u2')).toBe(false);
  });
});

describe('push session mark', () => {
  it('changes when a session ends in this tab, including without storage', () => {
    const before = getPushSessionMark();
    endPushSession();
    const afterEnd = getPushSessionMark();
    expect(afterEnd).not.toBe(before);

    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    notePushSessionEnd();
    expect(getPushSessionMark()).not.toBe(afterEnd);
  });

  it('changes when another tab records a session end', () => {
    const before = getPushSessionMark();
    localStorage.setItem(PUSH_SESSION_END_KEY, 'from-another-tab');
    expect(getPushSessionMark()).not.toBe(before);
  });

  it('is stable while no session ends', () => {
    expect(getPushSessionMark()).toBe(getPushSessionMark());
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

  it('keeps the flag while only an enable in flight holds the subscription, then finishes if that enable fails', async () => {
    const { unsubscribe } = setupBrowser();
    markPushCleanupPending();
    beginPushEnable('user-b');
    await finishPendingPushCleanup();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');

    // The enable failed: it recorded no owner and released its lease.
    endPushEnable();
    await finishPendingPushCleanup();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('keeps the flag under another tab lease, and clears it once that enable recorded its owner', async () => {
    const { unsubscribe } = setupBrowser();
    markPushCleanupPending();
    localStorage.setItem(PUSH_ENABLING_KEY, `user-b:${Date.now()}:tother1`);
    await finishPendingPushCleanup();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');

    setPushOwner('user-b');
    localStorage.removeItem(PUSH_ENABLING_KEY);
    await finishPendingPushCleanup();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('keeps the flag and does not throw when the browser lookup fails', async () => {
    setupBrowser({ rejectRegistration: true });
    markPushCleanupPending();
    await expect(finishPendingPushCleanup()).resolves.toBeUndefined();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
  });
});

describe('with the Web Locks API', () => {
  let locks: FakeWebLocks;
  beforeEach(() => {
    locks = installFakeWebLocks();
  });
  afterEach(() => {
    endPushEnable();
    locks.uninstall();
  });

  describe('withPushLock', () => {
    it('runs one section at a time, in request order, under the one push lock', async () => {
      const order: string[] = [];
      let finishFirst!: () => void;
      const first = withPushLock(async () => {
        order.push('first in');
        await new Promise<void>((resolve) => (finishFirst = resolve));
        order.push('first out');
      });
      const second = withPushLock(() => {
        order.push('second');
        return 'done';
      });
      await settle();
      expect(order).toEqual(['first in']);
      finishFirst();
      await first;
      await expect(second).resolves.toBe('done');
      expect(order).toEqual(['first in', 'first out', 'second']);
      expect(locks.requested).toEqual([PUSH_LOCK_NAME, PUSH_LOCK_NAME]);
    });

    it('passes on what the section throws, without running it again', async () => {
      const section = jest.fn(() => {
        throw new Error('boom');
      });
      await expect(withPushLock(section)).rejects.toThrow('boom');
      expect(section).toHaveBeenCalledTimes(1);
    });

    it('runs the section unlocked when the lock manager refuses the request', async () => {
      Object.defineProperty(navigator, 'locks', {
        value: { request: jest.fn().mockRejectedValue(new Error('SecurityError')) },
        configurable: true,
      });
      const section = jest.fn(() => 'ran');
      await expect(withPushLock(section)).resolves.toBe('ran');
      expect(section).toHaveBeenCalledTimes(1);
    });
  });

  describe('commitPushEnable', () => {
    const subscribed = async () => true;

    it('records the owner and settles a pending cleanup', async () => {
      markPushCleanupPending();
      await expect(commitPushEnable('u1', getPushSessionMark(), subscribed)).resolves.toBe(
        'committed'
      );
      expect(getPushOwner()).toBe('u1');
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
      expect(locks.requested).toEqual([PUSH_LOCK_NAME]);
    });

    it('writes nothing while another tab is in the critical section, and sees the logout recorded meanwhile', async () => {
      const session = getPushSessionMark();
      const release = await locks.hold(PUSH_LOCK_NAME);
      const lookup = jest.fn(subscribed);
      const committing = commitPushEnable('u1', session, lookup);
      await settle();
      expect(lookup).not.toHaveBeenCalled();
      expect(getPushOwner()).toBeNull();

      logoutInAnotherTab();
      release();
      await expect(committing).resolves.toBe('session-ended');
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    });

    it('gives the owner and the cleanup back to a logout that lands during its writes', async () => {
      // An interrupted logout's flag is pending, as when a successor enables.
      markPushCleanupPending();
      const session = getPushSessionMark();
      const realSetItem = Storage.prototype.setItem;
      let landed = false;
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
        this: Storage,
        key: string,
        value: string
      ) {
        // A session end does not wait for the lock: it writes its mark and its
        // flag after the commit checked the mark, before the commit's writes.
        if (key === PUSH_OWNER_KEY && !landed) {
          landed = true;
          realSetItem.call(this, PUSH_SESSION_END_KEY, 'other-tab-logout');
          realSetItem.call(this, PUSH_CLEANUP_KEY, '1');
        }
        realSetItem.call(this, key, value);
      });
      await expect(commitPushEnable('u1', session, subscribed)).resolves.toBe('session-ended');
      expect(landed).toBe(true);
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    });

    it('reports an owner it could not store, and keeps the pending cleanup', async () => {
      markPushCleanupPending();
      const realSetItem = Storage.prototype.setItem;
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
        this: Storage,
        key: string,
        value: string
      ) {
        if (key === PUSH_OWNER_KEY) throw new Error('QuotaExceededError');
        realSetItem.call(this, key, value);
      });
      await expect(commitPushEnable('u1', getPushSessionMark(), subscribed)).resolves.toBe(
        'unowned'
      );
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    });

    it('leaves the cleanup pending when the session ended, even if that logout found nothing to remove', async () => {
      const session = getPushSessionMark();
      // The logout ran before this enable's subscription existed and settled its flag.
      localStorage.setItem(PUSH_SESSION_END_KEY, 'other-tab-logout');
      await expect(commitPushEnable('u1', session, subscribed)).resolves.toBe('session-ended');
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    });

    it('gives up a lookup that never settles, and frees the lock', async () => {
      jest.useFakeTimers();
      try {
        const committing = commitPushEnable('u1', getPushSessionMark(), () => new Promise(() => {}));
        const failed = expect(committing).rejects.toThrow('timed out');
        await jest.advanceTimersByTimeAsync(5000);
        await failed;
        expect(locks.isHeld(PUSH_LOCK_NAME)).toBe(false);
        expect(getPushOwner()).toBeNull();
      } finally {
        jest.useRealTimers();
      }
    });

    it('writes nothing for a subscription that is gone', async () => {
      markPushCleanupPending();
      await expect(commitPushEnable('u1', getPushSessionMark(), async () => false)).resolves.toBe(
        'gone'
      );
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    });
  });

  describe('a session end', () => {
    it('takes back what a commit in its critical section wrote over it', async () => {
      const { unsubscribe } = setupBrowser();
      setPushOwner('user-a');
      // Another tab's enable for the outgoing account is inside the lock, past
      // its session check, when this tab's session ends.
      const release = await locks.hold(PUSH_LOCK_NAME);
      endPushSession();
      expect(getPushOwner()).toBeNull();
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
      // Its writes land after the session end's.
      localStorage.setItem(PUSH_OWNER_KEY, 'user-a');
      localStorage.removeItem(PUSH_CLEANUP_KEY);
      release();
      await settle();
      // Not mistaken for a successor's adoption: the owner is cleared again
      // and the outgoing account's subscription is removed.
      expect(getPushOwner()).toBeNull();
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
    });
  });

  describe('pending cleanup', () => {
    it('decides inside the lock, so an adoption another tab commits first is honoured', async () => {
      const { unsubscribe } = setupBrowser();
      markPushCleanupPending();
      const release = await locks.hold(PUSH_LOCK_NAME);
      const finishing = finishPendingPushCleanup();
      await settle();
      expect(unsubscribe).not.toHaveBeenCalled();
      // The tab holding the lock is an enable recording its owner.
      setPushOwner('user-b');
      release();
      await finishing;
      expect(unsubscribe).not.toHaveBeenCalled();
      expect(getPushOwner()).toBe('user-b');
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
    });

    it('releases the lock while the unsubscribe is in flight', async () => {
      const { unsubscribe } = setupBrowser();
      let finishUnsubscribe!: (ok: boolean) => void;
      unsubscribe.mockReturnValue(new Promise<boolean>((resolve) => (finishUnsubscribe = resolve)));
      markPushCleanupPending();
      const finishing = finishPendingPushCleanup();
      await settle();
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(locks.isHeld(PUSH_LOCK_NAME)).toBe(false);
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
      finishUnsubscribe(true);
      await finishing;
      expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
    });
  });
});

describe('pending cleanup and later session ends', () => {
  it('keeps the flag of a logout that began while an older cleanup was unsubscribing', async () => {
    const { unsubscribe } = setupBrowser();
    let finishUnsubscribe!: (ok: boolean) => void;
    unsubscribe.mockReturnValue(new Promise<boolean>((resolve) => (finishUnsubscribe = resolve)));
    markPushCleanupPending();
    const finishing = finishPendingPushCleanup();
    await settle();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    logoutInAnotherTab(); // its own cleanup is now owed
    finishUnsubscribe(true);
    await finishing;
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
  });
});

describe('pending cleanup and a session end during its last write', () => {
  it('puts back the flag of a logout that lands while the flag is being removed', async () => {
    const { unsubscribe } = setupBrowser();
    markPushCleanupPending();
    const realRemoveItem = Storage.prototype.removeItem;
    let landed = false;
    jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
      this: Storage,
      key: string
    ) {
      // Another tab's logout writes its mark and its flag between this
      // cleanup's session check and its removal of the flag.
      if (key === PUSH_CLEANUP_KEY && !landed) {
        landed = true;
        localStorage.setItem(PUSH_SESSION_END_KEY, 'other-tab-logout');
        localStorage.setItem(PUSH_CLEANUP_KEY, '1');
      }
      realRemoveItem.call(this, key);
    });
    await finishPendingPushCleanup();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(landed).toBe(true);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
  });
});

describe('endPushSession cleanup record', () => {
  it('leaves the cleanup pending when the unsubscribe fails, for the next page load to finish', async () => {
    const { unsubscribe } = setupBrowser();
    unsubscribe.mockRejectedValueOnce(new Error('InvalidStateError'));
    setPushOwner('u1');
    endPushSession();
    await settle();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');

    await finishPendingPushCleanup(); // the next page load
    expect(unsubscribe).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('removes the subscription even while the ended session has an enable in flight', async () => {
    // The page may unload before that enable can fail and clean up after itself.
    const { unsubscribe } = setupBrowser();
    beginPushEnable('u1');
    endPushSession();
    await settle();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
    endPushEnable();
  });

  it('records no cleanup where push is unsupported', () => {
    endPushSession();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });

  it('settles the cleanup at once when there is no subscription', async () => {
    setupBrowser();
    Object.defineProperty(navigator, 'serviceWorker', {
      value: { getRegistration: jest.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    endPushSession();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');
    await settle();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });
});

describe('a failed enable beside another tab that is adopting the subscription', () => {
  it('does not remove the subscription: the other tab is still seen enabling', async () => {
    const { unsubscribe } = setupBrowser();
    const [tabA, tabB] = [await openTab(), await openTab()];
    markPushCleanupPending(); // an interrupted logout
    tabA.beginPushEnable('user-b');
    // A second tab starts its own enable, fails, and runs the recovery.
    tabB.beginPushEnable('user-b');
    tabB.endPushEnable();
    await tabB.finishPendingPushCleanup();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('1');

    // Tab A fails too: now nobody is adopting it, and the cleanup goes through.
    tabA.endPushEnable();
    await tabA.finishPendingPushCleanup();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBeNull();
  });
});
