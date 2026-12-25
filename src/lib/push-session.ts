/**
 * Browser-side bookkeeping that ties a push subscription to the user who made
 * it. Dependency-free on purpose: api-client imports this from clearTokens(),
 * so it must never import api-client (directly or via lib/push).
 */

/** Path of the service worker served from /public; registered at the site root. */
export const SERVICE_WORKER_URL = '/sw.js';

/** localStorage key holding the id of the user who owns this browser's push subscription. */
export const PUSH_OWNER_KEY = 'push:owner';

/** True when the browser can register a worker, push, and show notifications. */
export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export function getPushOwner(): string | null {
  try {
    return localStorage.getItem(PUSH_OWNER_KEY);
  } catch {
    return null;
  }
}

/** Records the owner. False when the write failed, so the subscription is still unowned. */
export function setPushOwner(userId: string): boolean {
  try {
    localStorage.setItem(PUSH_OWNER_KEY, userId);
    return true;
  } catch {
    // storage unavailable: the guard will treat the subscription as unowned
    return false;
  }
}

export function clearPushOwner(): void {
  try {
    localStorage.removeItem(PUSH_OWNER_KEY);
  } catch {
    // ignore
  }
}

/** localStorage key for the cross-tab enable lease: `<userId>:<epoch ms>:<tab token>` (the token is absent in older leases). */
export const PUSH_ENABLING_KEY = 'push:enabling';

/** A lease older than this is ignored, so a tab that died mid-enable cannot block the guard forever. */
const ENABLE_LEASE_MS = 2 * 60 * 1000;

/**
 * How often a tab re-stamps its lease while its enable() is in flight. Rule: an
 * expired lease means the enabling tab is gone, never that it is slow. A
 * permission prompt or a registration request can outlast ENABLE_LEASE_MS, and
 * recovery in another tab must not take the subscription from under it. Well
 * under the lease so a background tab's throttled timers (one a minute) keep up.
 */
const ENABLE_LEASE_RENEW_MS = 30 * 1000;

/**
 * Renewal stops this long after enable() began. An enable stalled for good (a
 * prompt nobody answers, a request that never settles) must not hold off
 * another tab's logout recovery without limit. An enable that does resume
 * after this is still safe: it re-checks the endpoint before recording the
 * owner, and fails if recovery removed the subscription meanwhile.
 */
const ENABLE_LEASE_MAX_MS = 15 * 60 * 1000;

/**
 * The user whose enable() is in flight. enable() takes several async steps
 * (permission, registration, a POST) before it records the owner, and the
 * ownership guard must not drop the subscription it is binding in the meantime.
 * Kept in memory (this tab) and as a short-lived localStorage lease so the
 * guard in another tab sees it too.
 */
let enablingFor: string | null = null;

/** Random per-tab token, so a tab only ever removes the lease it wrote. */
const TAB_TOKEN = `t${Math.random().toString(36).slice(2, 10)}`;
let ownLease: string | null = null;
let leaseRenewal: ReturnType<typeof setInterval> | null = null;

function writeLease(userId: string): void {
  try {
    ownLease = `${userId}:${Date.now()}:${TAB_TOKEN}`;
    localStorage.setItem(PUSH_ENABLING_KEY, ownLease);
  } catch {
    // storage unavailable: only this tab is protected
  }
}

function stopLeaseRenewal(): void {
  if (leaseRenewal !== null) clearInterval(leaseRenewal);
  leaseRenewal = null;
}

export function beginPushEnable(userId: string): void {
  enablingFor = userId;
  writeLease(userId);
  stopLeaseRenewal();
  const started = Date.now();
  leaseRenewal = setInterval(() => {
    if (Date.now() - started >= ENABLE_LEASE_MAX_MS) {
      stopLeaseRenewal();
      return;
    }
    try {
      // Re-stamp our own lease, or take the slot back once nobody holds it.
      // Another tab's live lease is left alone: it protects the endpoint too.
      const shared = localStorage.getItem(PUSH_ENABLING_KEY);
      if (shared !== ownLease && leaseHolder() !== null) return;
    } catch {
      return;
    }
    writeLease(userId);
  }, ENABLE_LEASE_RENEW_MS);
}

export function endPushEnable(): void {
  enablingFor = null;
  stopLeaseRenewal();
  const mine = ownLease;
  ownLease = null;
  try {
    // Another tab may have replaced the shared lease; only remove our own.
    if (mine && localStorage.getItem(PUSH_ENABLING_KEY) === mine) {
      localStorage.removeItem(PUSH_ENABLING_KEY);
    }
  } catch {
    // ignore
  }
}

/** The user named by an unexpired shared lease, or null. */
function leaseHolder(): string | null {
  try {
    const lease = localStorage.getItem(PUSH_ENABLING_KEY);
    if (!lease) return null;
    // `<userId>:<ms>` (legacy) or `<userId>:<ms>:t<token>`.
    const match = /^(.*?):(\d+)(?::t[a-z0-9]+)?$/.exec(lease);
    if (!match) return null;
    return Date.now() - Number(match[2]) < ENABLE_LEASE_MS ? match[1] : null;
  } catch {
    return null;
  }
}

export function isPushEnableInProgress(userId: string): boolean {
  return enablingFor === userId || leaseHolder() === userId;
}

/**
 * True when this browser's push subscription has an owner, or is being given
 * one: enable() recorded a user for it, or an enable() is in flight in any
 * tab. Logout clears the owner before it starts tearing the subscription down,
 * so from then on a claimed endpoint is one the next account adopted, and it
 * is theirs to keep.
 */
export function isPushEndpointClaimed(): boolean {
  return getPushOwner() !== null || enablingFor !== null || leaseHolder() !== null;
}

/**
 * localStorage flag: a logout started dropping this browser's push
 * subscription and has not finished. Whoever loads a page next finishes it
 * (see `finishPendingPushCleanup`), so the outgoing account's endpoint cannot
 * stay bound just because the tab that logged out was closed, navigated away
 * or failed first.
 */
export const PUSH_CLEANUP_KEY = 'push:cleanup';

export function markPushCleanupPending(): void {
  try {
    localStorage.setItem(PUSH_CLEANUP_KEY, '1');
  } catch {
    // storage unavailable: only the in-flight teardown can finish the job
  }
}

export function clearPushCleanupPending(): void {
  try {
    localStorage.removeItem(PUSH_CLEANUP_KEY);
  } catch {
    // ignore
  }
}

export function isPushCleanupPending(): boolean {
  try {
    return localStorage.getItem(PUSH_CLEANUP_KEY) !== null;
  } catch {
    return false;
  }
}

/** localStorage key rewritten with a fresh token each time a session ends in any tab. */
export const PUSH_SESSION_END_KEY = 'push:session-end';

/** Session ends seen by this tab; also covers a browser whose storage is unavailable. */
let sessionEnds = 0;

/**
 * Record that a session is ending (logout, or the credentials being cleared).
 * An enable() that began before this must not finish as that session's: see
 * `getPushSessionMark`.
 */
export function notePushSessionEnd(): void {
  sessionEnds += 1;
  try {
    localStorage.setItem(
      PUSH_SESSION_END_KEY,
      `${Date.now()}:${Math.random().toString(36).slice(2, 10)}`
    );
  } catch {
    // storage unavailable: only this tab's enable sees it
  }
}

/**
 * A value that changes whenever a session ends in any tab. enable() reads it
 * before its first await and again before recording the owner: a different
 * value means a logout began in between, and that logout owns the cleanup.
 */
export function getPushSessionMark(): string {
  let shared: string | null = null;
  try {
    shared = localStorage.getItem(PUSH_SESSION_END_KEY);
  } catch {
    // storage unavailable
  }
  return `${sessionEnds}|${shared ?? ''}`;
}

/** The guard's unsubscribe, while it is resolving, so enable() never reuses a dying subscription. */
let guardDrop: Promise<unknown> | null = null;

export function setPushGuardDrop(drop: Promise<unknown> | null): void {
  guardDrop = drop;
}

export async function waitForPushGuardDrop(): Promise<void> {
  try {
    await guardDrop;
  } catch {
    // the guard already swallows its own errors
  }
}

/**
 * The browser half of a logout's push teardown: unsubscribe `subscription`
 * unless the endpoint is claimed (see `isPushEndpointClaimed`). It is a local
 * operation on an endpoint the outgoing account registered, so it needs no
 * credentials and runs whoever is signed in by now.
 *
 * The pending cleanup flag is cleared once the job is settled for good: the
 * subscription was removed, or a successor owns it (owner marker recorded). An
 * enable() in flight only postpones the removal. It is not ownership yet, so
 * the flag stays: if that enable fails, the next page load still finishes the
 * cleanup; if it succeeds, it clears the flag itself. A rejected unsubscribe
 * also leaves the flag for the next page load, and rethrows.
 */
export async function dropPushSubscriptionUnlessClaimed(
  subscription: Pick<PushSubscription, 'unsubscribe'>
): Promise<void> {
  // No await between this check and the unsubscribe call.
  if (!isPushEndpointClaimed()) {
    const dropping = subscription.unsubscribe();
    guardDrop = dropping; // enable() waits for this before reusing a subscription
    try {
      await dropping;
    } finally {
      if (guardDrop === dropping) guardDrop = null;
    }
  } else if (getPushOwner() === null) {
    return; // held back by an enable in flight only: decided once it settles
  }
  clearPushCleanupPending();
}

/**
 * Finish a logout's push teardown that did not complete (flag still set). Run
 * on every page load, signed in or not, so it also covers pages without the
 * dashboard's ownership guard (the onboarding picker, the auth pages). Never
 * throws.
 */
export async function finishPendingPushCleanup(): Promise<void> {
  try {
    if (!isPushCleanupPending()) return;
    if (!isPushSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) {
      clearPushCleanupPending();
      return;
    }
    await dropPushSubscriptionUnlessClaimed(subscription);
  } catch {
    // best effort: the flag stays, and the next page load tries again
  }
}

/**
 * Drop this browser's push subscription without any network or auth. Once the
 * browser unsubscribes, the push service answers 410 and the backend deletes
 * the row on its next send, so this works even after the session expired and
 * an authenticated DELETE would 401. Never throws.
 */
export async function dropBrowserPushSubscription(): Promise<void> {
  try {
    if (!isPushSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    // best effort
  }
}

/** Session-end hook: fire-and-forget; never throws and never blocks. */
export function endPushSession(): void {
  notePushSessionEnd();
  try {
    void dropBrowserPushSubscription();
  } catch {
    // ignore
  }
  clearPushOwner();
}
