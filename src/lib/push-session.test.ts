import {
  PUSH_CLEANUP_KEY,
  PUSH_OWNER_KEY,
  endPushSession,
  getPushOwner,
  holdPushRecovery,
  isPushCleanupPending,
  recoverPushSubscription,
  removePushSubscription,
  removePushSubscriptionAt,
  setPushOwner,
} from './push-session';
import {
  installFakePushBrowser,
  settle,
  type FakePushBrowser,
} from '@/test-utils/fake-push-browser';

/** A second copy of the module: another tab on the same storage and browser. */
function otherTab(): typeof import('./push-session') {
  let tab!: typeof import('./push-session');
  jest.isolateModules(() => {
    tab = jest.requireActual('./push-session');
  });
  return tab;
}

let browser: FakePushBrowser;

beforeEach(() => {
  localStorage.clear();
  browser = installFakePushBrowser();
});

afterEach(() => {
  jest.restoreAllMocks();
  browser.uninstall();
});

describe('owner marker', () => {
  it('is the bare user id, as older builds wrote it', () => {
    expect(getPushOwner()).toBeNull();
    expect(setPushOwner('user-1')).toBe(true);
    expect(localStorage.getItem(PUSH_OWNER_KEY)).toBe('user-1');
    expect(getPushOwner()).toBe('user-1');
  });

  it('reports a write that did not stick, and never throws', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(setPushOwner('user-1')).toBe(false);
    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(getPushOwner()).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });
});

describe('removePushSubscription', () => {
  it('flags the removal and drops the owner marker before its first await', async () => {
    await browser.subscribe();
    setPushOwner('user-1');

    const removing = removePushSubscription();

    expect(isPushCleanupPending()).toBe(true);
    expect(getPushOwner()).toBeNull();
    expect(browser.lookups).toBe(0);
    await removing;
  });

  it('removes whatever subscription exists, whoever owns it by then', async () => {
    await browser.subscribe();
    const removing = removePushSubscription();
    // Another account "adopts" the endpoint while the removal is in flight.
    setPushOwner('user-2');

    await expect(removing).resolves.toBe(true);

    expect(browser.current).toBeNull();
    expect(getPushOwner()).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('is idempotent: nothing to remove still settles the flag', async () => {
    await expect(removePushSubscription()).resolves.toBe(true);
    await expect(removePushSubscription()).resolves.toBe(true);
    expect(browser.unsubscribes).toBe(0);
    expect(isPushCleanupPending()).toBe(false);
  });

  it('keeps the flag until a fresh lookup confirms the subscription is gone', async () => {
    await browser.subscribe();
    browser.stickyUnsubscribe = true;

    await expect(removePushSubscription()).resolves.toBe(false);

    expect(browser.unsubscribes).toBe(1);
    expect(isPushCleanupPending()).toBe(true);
  });

  it('keeps the flag and does not throw when unsubscribe rejects', async () => {
    await browser.subscribe();
    browser.failUnsubscribe = true;

    await expect(removePushSubscription()).resolves.toBe(false);

    expect(browser.current).not.toBeNull();
    expect(isPushCleanupPending()).toBe(true);
  });

  it('keeps the flag and does not throw when the lookup rejects', async () => {
    browser.failLookup = true;
    await expect(removePushSubscription()).resolves.toBe(false);
    expect(isPushCleanupPending()).toBe(true);
  });

  it('settles the flag where push is unsupported (there is nothing to remove)', async () => {
    browser.uninstall();
    setPushOwner('user-1');
    await expect(removePushSubscription()).resolves.toBe(true);
    expect(isPushCleanupPending()).toBe(false);
    expect(getPushOwner()).toBeNull();
  });

  it('does not erase the flag of a removal that started later in a tab that then died', async () => {
    await browser.subscribe();
    let release!: () => void;
    browser.holdUnsubscribe = new Promise<void>((resolve) => {
      release = resolve;
    });
    const removing = removePushSubscription();
    await settle();
    // Tab B ends a session and is closed before its own removal runs.
    otherTab().beginPushRemoval();
    release();

    await expect(removing).resolves.toBe(true);

    expect(isPushCleanupPending()).toBe(true);
  });
});

describe('removePushSubscription: notifications already on display', () => {
  it('closes them, so the next person on the device cannot read them', async () => {
    await browser.subscribe();
    browser.show('Job accepted');
    browser.show('New message');

    await expect(removePushSubscription()).resolves.toBe(true);
    await settle();

    expect(browser.shown).toEqual([]);
  });

  it('closes them when there is no subscription left to remove', async () => {
    browser.show('Job accepted');

    await expect(removePushSubscription()).resolves.toBe(true);
    await settle();

    expect(browser.shown).toEqual([]);
  });

  it('closes them even when the unsubscribe is refused', async () => {
    await browser.subscribe();
    browser.failUnsubscribe = true;
    browser.show('Job accepted');

    await expect(removePushSubscription()).resolves.toBe(false);
    await settle();

    expect(browser.shown).toEqual([]);
  });

  it('closes one delivered while the unsubscribe was in flight', async () => {
    await browser.subscribe();
    let release!: () => void;
    browser.holdUnsubscribe = new Promise<void>((resolve) => (release = resolve));
    const removing = removePushSubscription();
    await settle();
    browser.show('Arrived late');
    release();

    await expect(removing).resolves.toBe(true);
    await settle();

    expect(browser.shown).toEqual([]);
  });

  it.each([
    ['rejects', (b: FakePushBrowser) => (b.failNotifications = true)],
    ['never answers', (b: FakePushBrowser) => (b.holdNotifications = new Promise(() => undefined))],
    ['is missing', (b: FakePushBrowser) => (b.noNotificationList = true)],
  ])('still removes the subscription when getNotifications %s', async (_case, arrange) => {
    await browser.subscribe();
    setPushOwner('user-1');
    browser.show('Job accepted');
    arrange(browser);

    await expect(removePushSubscription()).resolves.toBe(true);

    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('leaves a successor’s notifications when the list answers after it enabled', async () => {
    await browser.subscribe();
    let release!: () => void;
    browser.holdNotifications = new Promise<void>((resolve) => (release = resolve));
    await expect(removePushSubscription()).resolves.toBe(true);
    await browser.subscribe();
    setPushOwner('user-2');
    browser.show('For user-2');
    release();
    await settle();

    expect(browser.shown.map((n) => n.title)).toEqual(['For user-2']);
  });

  it('closes the rest when one refuses to close', async () => {
    browser.show('Stuck');
    browser.shown[0].close = () => {
      throw new Error('close failed');
    };
    browser.show('Job accepted');

    await expect(removePushSubscription()).resolves.toBe(true);
    await settle();

    expect(browser.shown.map((n) => n.title)).toEqual(['Stuck']);
  });

  it('is done by recovery removing a subscription it cannot attribute', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    browser.show('For user-1');

    await recoverPushSubscription(() => 'user-2');
    await settle();

    expect(browser.current).toBeNull();
    expect(browser.shown).toEqual([]);
  });

  it('is not done by recovery keeping the signed-in user’s subscription', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    browser.show('For user-1');

    await recoverPushSubscription(() => 'user-1');
    await settle();

    expect(browser.shown).toHaveLength(1);
  });

  it('is not done by a targeted removal: the same user is still signed in', async () => {
    const own = await browser.subscribe();
    setPushOwner('user-1');
    browser.show('Job accepted');

    await expect(removePushSubscriptionAt(own.endpoint)).resolves.toBe(true);
    await settle();

    expect(browser.current).toBeNull();
    expect(browser.shown).toHaveLength(1);
  });
});

describe('removePushSubscriptionAt (one endpoint, for a user action)', () => {
  it('removes the endpoint the browser holds, with its owner marker and its own flag', async () => {
    const subscription = await browser.subscribe();
    setPushOwner('user-1');
    const removing = removePushSubscriptionAt(subscription.endpoint);
    // It looks first: nothing is written before the lookup answered.
    expect(isPushCleanupPending()).toBe(false);
    expect(getPushOwner()).toBe('user-1');
    await expect(removing).resolves.toBe(true);
    expect(browser.current).toBeNull();
    expect(getPushOwner()).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('keeps the owner marker a replacement already had when it was called', async () => {
    const replacement = await browser.subscribe();
    setPushOwner('user-2'); // the replacement finished enabling before this call

    await expect(removePushSubscriptionAt('https://push/gone')).resolves.toBe(true);

    expect(browser.current).toBe(replacement);
    expect(browser.unsubscribes).toBe(0);
    expect(getPushOwner()).toBe('user-2');
    expect(isPushCleanupPending()).toBe(false);
    // So the next recovery keeps it.
    await recoverPushSubscription(() => 'user-2');
    expect(browser.current).toBe(replacement);
  });

  it('neither overwrites nor clears a pending session cleanup when the browser holds a different endpoint', async () => {
    const live = await browser.subscribe();
    localStorage.setItem(PUSH_CLEANUP_KEY, 'session-end'); // an interrupted session-end removal

    const removing = removePushSubscriptionAt('https://push/older');
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('session-end');
    await expect(removing).resolves.toBe(true);

    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('session-end');
    expect(browser.current).toBe(live);
    // The session-end removal is still owed, and recovery still does it.
    await recoverPushSubscription(() => 'user-1');
    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('removes its endpoint but leaves a flag it did not write', async () => {
    const subscription = await browser.subscribe();
    localStorage.setItem(PUSH_CLEANUP_KEY, 'session-end');

    await expect(removePushSubscriptionAt(subscription.endpoint)).resolves.toBe(true);

    expect(browser.current).toBeNull();
    expect(localStorage.getItem(PUSH_CLEANUP_KEY)).toBe('session-end');
  });

  it('changes nothing when the browser holds no subscription', async () => {
    setPushOwner('user-1');
    await expect(removePushSubscriptionAt('https://push/gone')).resolves.toBe(true);
    expect(getPushOwner()).toBe('user-1');
    expect(isPushCleanupPending()).toBe(false);
  });

  it('leaves its flag for recovery when unsubscribe rejects', async () => {
    const subscription = await browser.subscribe();
    browser.failUnsubscribe = true;
    await expect(removePushSubscriptionAt(subscription.endpoint)).resolves.toBe(false);
    expect(browser.current).toBe(subscription);
    expect(isPushCleanupPending()).toBe(true);
  });

  it('reports failure, and writes nothing, when it cannot look', async () => {
    const subscription = await browser.subscribe();
    setPushOwner('user-1');
    browser.failLookup = true;
    await expect(removePushSubscriptionAt(subscription.endpoint)).resolves.toBe(false);
    expect(getPushOwner()).toBe('user-1');
    expect(isPushCleanupPending()).toBe(false);
  });
});

describe('endPushSession', () => {
  it('flags synchronously, removes in the background and never throws', async () => {
    await browser.subscribe();
    setPushOwner('user-1');

    expect(() => endPushSession()).not.toThrow();
    expect(isPushCleanupPending()).toBe(true);
    expect(getPushOwner()).toBeNull();

    await settle();
    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('leaves the flag when the browser refuses', async () => {
    await browser.subscribe();
    browser.failUnsubscribe = true;
    endPushSession();
    await settle();
    expect(isPushCleanupPending()).toBe(true);
  });
});

describe('recoverPushSubscription (every page load)', () => {
  it('keeps a subscription whose marker is the signed-in user (bare id, as older builds wrote it)', async () => {
    await browser.subscribe();
    localStorage.setItem(PUSH_OWNER_KEY, 'user-1');

    await recoverPushSubscription(() => 'user-1');

    expect(browser.current).not.toBeNull();
    expect(browser.unsubscribes).toBe(0);
    expect(getPushOwner()).toBe('user-1');
    expect(isPushCleanupPending()).toBe(false);
  });

  it('removes a subscription whose marker names a different user', async () => {
    await browser.subscribe();
    localStorage.setItem(PUSH_OWNER_KEY, 'user-1');

    await recoverPushSubscription(() => 'user-2');

    expect(browser.current).toBeNull();
    expect(getPushOwner()).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('removes a subscription with no marker', async () => {
    await browser.subscribe();
    await recoverPushSubscription(() => 'user-1');
    expect(browser.current).toBeNull();
  });

  it('removes a subscription when nobody is signed in', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    await recoverPushSubscription(() => null);
    expect(browser.current).toBeNull();
    expect(getPushOwner()).toBeNull();
  });

  it('finishes a pending removal even when the marker names the signed-in user', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    // An older build wrote the flag as '1'.
    localStorage.setItem(PUSH_CLEANUP_KEY, '1');

    await recoverPushSubscription(() => 'user-1');

    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('clears a pending flag when there is nothing left to remove', async () => {
    localStorage.setItem(PUSH_CLEANUP_KEY, '1');
    await recoverPushSubscription(() => 'user-1');
    expect(isPushCleanupPending()).toBe(false);
  });

  it('keeps a pending flag when the removal fails again', async () => {
    await browser.subscribe();
    localStorage.setItem(PUSH_CLEANUP_KEY, '1');
    browser.failUnsubscribe = true;
    await recoverPushSubscription(() => 'user-1');
    expect(isPushCleanupPending()).toBe(true);
  });

  it('judges ownership after its lookup, not before', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    let signedIn: string | null = 'user-1';

    const recovering = recoverPushSubscription(() => signedIn);
    signedIn = 'user-2'; // handed over while the lookup was in flight
    await recovering;

    expect(browser.current).toBeNull();
  });

  it('sets the flag when it cannot tell what the browser holds', async () => {
    browser.failLookup = true;
    await expect(recoverPushSubscription(() => 'user-1')).resolves.toBeUndefined();
    expect(isPushCleanupPending()).toBe(true);
  });

  it('touches nothing without a subscription or a flag', async () => {
    setPushOwner('user-1');
    await recoverPushSubscription(() => 'user-1');
    expect(browser.unsubscribes).toBe(0);
    expect(isPushCleanupPending()).toBe(false);
  });
});

describe('recoverPushSubscription while this tab is enabling', () => {
  it('still finishes a pending removal: the hold only covers the ownership check', async () => {
    await browser.subscribe();
    const release = holdPushRecovery();
    // A session end whose removal the browser refused, during the enable's POST.
    browser.failUnsubscribe = true;
    endPushSession();
    await settle();
    expect(browser.current).not.toBeNull();
    expect(isPushCleanupPending()).toBe(true);

    browser.failUnsubscribe = false;
    await recoverPushSubscription(() => null);

    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
    release();
  });

  it('leaves the not yet owned subscription of the enable alone when nothing is pending', async () => {
    const subscription = await browser.subscribe();
    const release = holdPushRecovery();
    await recoverPushSubscription(() => 'user-1');
    expect(browser.current).toBe(subscription);
    release();
    await recoverPushSubscription(() => 'user-1');
    expect(browser.current).toBeNull();
  });
});

describe('two tabs', () => {
  it('session expiry with a rejected unsubscribe is finished by the next page load', async () => {
    await browser.subscribe();
    setPushOwner('user-1');
    browser.failUnsubscribe = true;

    // Tab A: the session expires; the browser refuses to unsubscribe.
    endPushSession();
    await settle();
    expect(browser.current).not.toBeNull();
    expect(isPushCleanupPending()).toBe(true);

    // The next page load, in a new tab, with the next account signed in.
    browser.failUnsubscribe = false;
    await otherTab().recoverPushSubscription(() => 'user-2');

    expect(browser.current).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('a tab that died after enabling for an account that has since signed out is cleaned up on load', async () => {
    // Tab B registered a subscription for user-1 and was closed; user-1's
    // logout elsewhere could not see it (it ran first).
    await removePushSubscription();
    await browser.subscribe();
    otherTab().setPushOwner('user-1');

    await recoverPushSubscription(() => null);

    expect(browser.current).toBeNull();
  });
});
