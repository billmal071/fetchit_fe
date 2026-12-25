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
 * reports success after re-reading that its subscription survived.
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

const currentSubscription = async (): Promise<PushSubscription | null> => {
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
};

/**
 * Remove this browser's push subscription, whoever made it. Unconditional and
 * idempotent; needs no network or credentials (once the browser unsubscribes,
 * the push service rejects the endpoint and the backend drops the row on its
 * next send). The removal is begun synchronously, before the first await, and
 * the flag is cleared only once a fresh lookup confirms no subscription is
 * left. Any failure leaves the flag for the next page load
 * (`recoverPushSubscription`). Never throws; resolves true when confirmed gone.
 */
export async function removePushSubscription(): Promise<boolean> {
  const mark = beginPushRemoval();
  try {
    if (isPushSupported()) {
      const subscription = await currentSubscription();
      if (subscription) {
        await subscription.unsubscribe();
        if (await currentSubscription()) return false;
      }
    }
    // Again: an enable() elsewhere may have named an owner for what was just removed.
    remove(PUSH_OWNER_KEY);
    if (read(PUSH_CLEANUP_KEY) === mark) remove(PUSH_CLEANUP_KEY);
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
 * enable() in flight; enable() notices and reports a failure. Never throws.
 */
export async function recoverPushSubscription(signedInUserId: () => string | null): Promise<void> {
  try {
    if (!isPushCleanupPending()) {
      if (!isPushSupported() || !(await currentSubscription())) return;
      // Re-read after the await, and decide in the same tick.
      const userId = signedInUserId();
      if (userId !== null && getPushOwner() === userId && !isPushCleanupPending()) return;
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
