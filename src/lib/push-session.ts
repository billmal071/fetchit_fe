/**
 * Browser-side bookkeeping that ties a push subscription to the user who made
 * it. Dependency-free on purpose: api-client imports this from clearTokens(),
 * so it must never import api-client (directly or via lib/push).
 *
 * One rule: WHEN IN DOUBT, REMOVE. Having to turn notifications on again is
 * acceptable; a subscription that outlives the session that made it is not.
 * So nothing here tries to preserve a subscription across a race between
 * tabs: a session end removes whatever exists, every page load removes
 * whatever it cannot attribute to the signed-in user, and enable() only
 * names an owner after re-reading that its subscription survived.
 */

/** Path of the service worker served from /public; registered at the site root. */
export const SERVICE_WORKER_URL = '/sw.js';

/** localStorage key holding the bare id of the user who owns this browser's push subscription. */
export const PUSH_OWNER_KEY = 'push:owner';

/** localStorage key: a removal of this browser's push subscription was started and is not confirmed. */
export const PUSH_CLEANUP_KEY = 'push:cleanup';

/** True when the browser can register a worker, push, and show notifications. */
export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const remove = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export const getPushOwner = (): string | null => read(PUSH_OWNER_KEY);

/** Record `userId` as the owner. False when the write did not stick, which callers treat as "not owned". */
export function setPushOwner(userId: string): boolean {
  try {
    localStorage.setItem(PUSH_OWNER_KEY, userId);
  } catch {
    return false;
  }
  return getPushOwner() === userId;
}

/**
 * Drop the owner marker when it names `userId` and the browser was just seen
 * to hold no subscription: a marker with nothing behind it would make the next
 * endpoint look owned in other tabs before its registration succeeded.
 */
export function forgetPushOwner(userId: string): void {
  if (getPushOwner() === userId) remove(PUSH_OWNER_KEY);
}

/**
 * Start a removal, synchronously: set the pending flag and drop the owner
 * marker, so from this tick on no tab treats the subscription as anyone's.
 * Returns the flag value written. Each removal writes its own value and clears
 * the flag only while it still holds that value, so a removal that finishes
 * cannot erase the flag of one that started later and whose tab was closed or
 * navigated before it ran.
 */
export function beginPushRemoval(): string {
  const mark = `${Date.now()}:${Math.random().toString(36).slice(2)}`;
  try {
    localStorage.setItem(PUSH_CLEANUP_KEY, mark);
  } catch {
    // storage unavailable: only the removal in flight can finish the job
  }
  remove(PUSH_OWNER_KEY);
  return mark;
}

export const isPushCleanupPending = (): boolean => read(PUSH_CLEANUP_KEY) !== null;

const removalListeners = new Set<() => void>();

/** Be told when this tab confirms a removal, so a mounted toggle can re-read. Returns the unsubscribe. */
export function onPushRemoved(listener: () => void): () => void {
  removalListeners.add(listener);
  return () => {
    removalListeners.delete(listener);
  };
}

// This tab's enable() calls in flight. Memory only: other tabs are not held back.
let enabling = 0;

/**
 * Hold back this tab's own ownership check while its enable() runs: the owner
 * is named only once the backend accepted the endpoint, so until then a token
 * refresh here would find an unmarked subscription. A pending removal is not
 * held back. enable() re-checks everything itself before naming the owner.
 * Returns the release.
 */
export function holdPushRecovery(): () => void {
  enabling += 1;
  return () => {
    enabling -= 1;
  };
}

const currentSubscription = async (): Promise<PushSubscription | null> => {
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
};

/**
 * Close every notification this origin is still showing. They were delivered
 * to the session that is ending and stay readable in the notification tray
 * (and through `getNotifications()`) after it, by whoever uses the device
 * next. Best effort: nothing waits for it and it never throws. It closes
 * nothing once an owner is recorded again: every removal drops the marker
 * first, so a marker means a later enable() succeeded and the list may hold
 * that account's notifications.
 */
async function closeShownNotifications(): Promise<void> {
  try {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    if (typeof registration?.getNotifications !== 'function') return;
    const shown = await registration.getNotifications();
    // No await between this check and the closes.
    if (getPushOwner() !== null) return;
    for (const notification of shown) {
      try {
        notification.close();
      } catch {
        // keep closing the rest
      }
    }
  } catch {
    // best effort
  }
}

/**
 * SESSION removal: remove this browser's push subscription, whoever made it.
 * For a session end, an account change, and recovery. Unconditional and
 * idempotent. It also closes the notifications already on display, which a
 * targeted removal (the same user turning push off) does not. Needs no network or credentials (once the browser unsubscribes,
 * the push service rejects the endpoint and the backend drops the row on its
 * next send). The removal is begun synchronously, before the first await, and
 * the flag is cleared only once a fresh lookup confirms no subscription is
 * left. Any failure leaves the flag for the next page load
 * (`recoverPushSubscription`). Never throws; resolves true when confirmed gone.
 */
export async function removePushSubscription(): Promise<boolean> {
  const mark = beginPushRemoval();
  // Not awaited: a browser that fails or stalls here must not hold up the unsubscribe.
  void closeShownNotifications();
  try {
    const found = isPushSupported() ? await currentSubscription() : null;
    if (found) {
      await found.unsubscribe();
      if (await currentSubscription()) return false;
      // Again: a push delivered while the unsubscribe was in flight.
      void closeShownNotifications();
    }
    // Again: an enable() elsewhere may have named an owner for what was just removed.
    remove(PUSH_OWNER_KEY);
    if (read(PUSH_CLEANUP_KEY) === mark) remove(PUSH_CLEANUP_KEY);
    removalListeners.forEach((listener) => listener());
    return true;
  } catch {
    return false;
  }
}

/**
 * TARGETED removal: remove the one subscription a user action looked at or
 * made (Turn off, the rollback of a failed enable), and nothing else. It
 * looks first: when the browser holds anything other than `endpoint`, it
 * changes nothing, neither the owner marker nor the pending flag, which then
 * belong to a different subscription or to a session removal. On a match it
 * flags the removal like a session removal does, but never overwrites or
 * clears a flag it did not write. Never throws; resolves true when `endpoint`
 * is not, or is no longer, what the browser holds.
 */
export async function removePushSubscriptionAt(endpoint: string): Promise<boolean> {
  try {
    const found = isPushSupported() ? await currentSubscription() : null;
    if (found?.endpoint !== endpoint) return true;
    // Same tick as the lookup: the marker and the flag are about this endpoint.
    let mark: string | null = null;
    if (!isPushCleanupPending()) mark = beginPushRemoval();
    else remove(PUSH_OWNER_KEY);
    await found.unsubscribe();
    const left = await currentSubscription();
    if (left?.endpoint === endpoint) return false;
    // Again, as a session removal does; not when another subscription is there now.
    if (left === null) remove(PUSH_OWNER_KEY);
    if (mark !== null && read(PUSH_CLEANUP_KEY) === mark) remove(PUSH_CLEANUP_KEY);
    removalListeners.forEach((listener) => listener());
    return true;
  } catch {
    return false;
  }
}

/**
 * Run on every page load, when a tab becomes visible, and whenever the stored
 * session changes: finish a removal that did not complete, and remove a
 * subscription that is not provably the signed-in user's (no owner marker, a
 * marker naming someone else, or nobody signed in). It does not wait for an
 * enable() in flight in another tab; that enable() notices and reports a
 * failure. This tab's own enable() holds back only the ownership check: a
 * pending removal is always finished, and the enable() then fails its verify.
 * Never throws.
 */
export async function recoverPushSubscription(signedInUserId: () => string | null): Promise<void> {
  try {
    if (!isPushCleanupPending()) {
      if (enabling > 0) return;
      if (!isPushSupported() || !(await currentSubscription())) return;
      // Re-read after the await, and decide in the same tick.
      const userId = signedInUserId();
      if (
        !isPushCleanupPending() &&
        (enabling > 0 || (userId !== null && getPushOwner() === userId))
      )
        return;
    }
  } catch {
    // Cannot tell what this browser holds: leave the flag so the next load retries.
    beginPushRemoval();
    return;
  }
  await removePushSubscription();
}

/** Session-end hook for clearTokens(): flags synchronously, removes in the background, never throws. */
export function endPushSession(): void {
  void removePushSubscription();
}
