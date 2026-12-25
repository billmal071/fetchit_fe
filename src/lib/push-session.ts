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

/** Name of the one Web Lock that serialises the push hand-over across tabs. */
export const PUSH_LOCK_NAME = 'fetchit:push-session';

/**
 * Run `section` while holding the cross-tab push lock, so that only one tab at
 * a time reads the hand-over state (owner, cleanup flag, session mark, leases),
 * decides, and writes. localStorage alone cannot do that: every check-then-write
 * on it leaves a window for another tab.
 *
 * Rules for a section: storage reads and writes and local browser calls only.
 * No network, and nothing awaited that can take long, because every other tab's
 * commit or cleanup queues behind it.
 *
 * Without the Web Locks API (older browsers, jsdom) the section simply runs:
 * same behaviour as before the lock, same cross-tab windows.
 */
export async function withPushLock<T>(section: () => T | Promise<T>): Promise<T> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  if (!locks || typeof locks.request !== 'function') return section();
  let entered = false;
  try {
    return await locks.request(PUSH_LOCK_NAME, () => {
      entered = true;
      return section();
    });
  } catch (error) {
    if (entered) throw error;
    // The lock manager refused the request itself (e.g. an inactive document).
    return section();
  }
}

/**
 * localStorage key prefix for the cross-tab enable leases. Each tab writes its
 * own key, `push:enabling:<tab token>` = `<userId>:<epoch ms>`, so one tab can
 * never overwrite or remove another tab's lease. The bare key is the single
 * shared slot older builds wrote (`<userId>:<epoch ms>[:<tab token>]`): still
 * honoured while such a tab is open, never written.
 */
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

/** This tab's own lease key. Random per page load, so no other tab writes it. */
const OWN_LEASE_KEY = `${PUSH_ENABLING_KEY}:t${Math.random().toString(36).slice(2, 10)}`;
let leaseRenewal: ReturnType<typeof setInterval> | null = null;

/**
 * Lease writes take no lock: beginPushEnable() must stay synchronous (it runs
 * inside the click, before the permission prompt), and a tab only ever writes
 * its own key, so there is nothing for two tabs to race on.
 */
function writeLease(userId: string): void {
  try {
    localStorage.setItem(OWN_LEASE_KEY, `${userId}:${Date.now()}`);
  } catch {
    // storage unavailable: only this tab is protected
  }
}

function stopLeaseRenewal(): void {
  if (leaseRenewal !== null) clearInterval(leaseRenewal);
  leaseRenewal = null;
}

/** Every lease in storage: `[key, userId, stamped at]`. */
function readLeases(): Array<[key: string, userId: string, stamped: number]> {
  const leases: Array<[string, string, number]> = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key === null) continue;
      if (key !== PUSH_ENABLING_KEY && !key.startsWith(`${PUSH_ENABLING_KEY}:`)) continue;
      // `<userId>:<ms>`, or `<userId>:<ms>:<token>` in the shared slot of older builds.
      const match = /^(.*?):(\d+)(?::t[a-z0-9]+)?$/.exec(localStorage.getItem(key) ?? '');
      if (match) leases.push([key, match[1], Number(match[2])]);
    }
  } catch {
    // storage unavailable: no shared leases
  }
  return leases;
}

/**
 * Remove leases left by tabs that died mid-enable. Only ones stamped longer ago
 * than a lease can be renewed for, so a tab that is merely slow keeps its own.
 */
function purgeDeadLeases(): void {
  const deadBefore = Date.now() - ENABLE_LEASE_MAX_MS - ENABLE_LEASE_MS;
  for (const [key, , stamped] of readLeases()) {
    if (key === OWN_LEASE_KEY || key === PUSH_ENABLING_KEY || stamped >= deadBefore) continue;
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

export function beginPushEnable(userId: string): void {
  enablingFor = userId;
  purgeDeadLeases();
  writeLease(userId);
  stopLeaseRenewal();
  const started = Date.now();
  leaseRenewal = setInterval(() => {
    if (Date.now() - started >= ENABLE_LEASE_MAX_MS) {
      stopLeaseRenewal();
      return;
    }
    writeLease(userId);
  }, ENABLE_LEASE_RENEW_MS);
}

export function endPushEnable(): void {
  enablingFor = null;
  stopLeaseRenewal();
  try {
    localStorage.removeItem(OWN_LEASE_KEY);
  } catch {
    // ignore
  }
}

/** The users named by unexpired leases, in any tab. */
function leaseHolders(): string[] {
  const now = Date.now();
  return readLeases()
    .filter(([, , stamped]) => now - stamped < ENABLE_LEASE_MS)
    .map(([, userId]) => userId);
}

export function isPushEnableInProgress(userId: string): boolean {
  return enablingFor === userId || leaseHolders().includes(userId);
}

/**
 * True when this browser's push subscription has an owner, or is being given
 * one: enable() recorded a user for it, or an enable() is in flight in any
 * tab. Logout clears the owner before it starts tearing the subscription down,
 * so from then on a claimed endpoint is one the next account adopted, and it
 * is theirs to keep.
 */
export function isPushEndpointClaimed(): boolean {
  return getPushOwner() !== null || enablingFor !== null || leaseHolders().length > 0;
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

function clearPushCleanupPending(): void {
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
 * Clear the pending cleanup flag for a job that was settled at session mark
 * `mark`, unless a session ended since: that logout set the flag for its own
 * cleanup, which is still owed. Call inside the push lock.
 *
 * A session end writes its mark, then the flag, without waiting for the lock
 * (see `recordPushSessionEnd`), so it can land between any two statements
 * here. Hence the second read: a mark that changed during the removal means
 * the removal may have taken that logout's flag, and it is put back.
 */
function settleCleanupSince(mark: string): void {
  if (getPushSessionMark() !== mark) return;
  clearPushCleanupPending();
  if (getPushSessionMark() !== mark) markPushCleanupPending();
}

/** Under the push lock: the cleanup owed at `mark` is done (nothing is left to remove). */
export function settlePushCleanup(mark: string): Promise<void> {
  return withPushLock(() => settleCleanupSince(mark));
}

/**
 * The synchronous half of a session end (logout, expiry): the session mark,
 * then the pending cleanup flag, then the owner. Blind writes, in that order,
 * with no lock: the callers cannot wait (clearTokens is synchronous, and the
 * tab may be gone a moment later). Whoever commits under the lock re-reads the
 * mark after writing and undoes its writes if a session ended meanwhile, and
 * `confirmPushSessionEnd` repeats these writes under the lock. Together they
 * cover a session end landing anywhere around a commit, as long as each tab
 * sees the other's writes at once or the ending tab lives until its lock is
 * granted. Browsers do not promise the first across processes.
 */
export function recordPushSessionEnd(): void {
  notePushSessionEnd();
  if (isPushSupported()) markPushCleanupPending();
  clearPushOwner();
}

/**
 * The second half of a session end, under the push lock: write the flag and
 * clear the owner again. A commit that was in its critical section when the
 * session ended may not have seen the mark and may have written over the
 * first, unlocked writes. Requested in the same tick as
 * `recordPushSessionEnd`, so it is queued ahead of any commit made for the
 * next session: an owner found here is never the successor's.
 */
export function confirmPushSessionEnd(): Promise<void> {
  return withPushLock(() => {
    if (isPushSupported()) markPushCleanupPending();
    clearPushOwner();
  });
}

/** How long the commit waits, inside the lock, for the browser's subscription lookup. */
const COMMIT_LOOKUP_MS = 5000;

export type PushEnableOutcome =
  /** The owner is recorded; a logout's pending cleanup has nothing left to remove. */
  | 'committed'
  /** The subscription is not the registered one any more. */
  | 'gone'
  /** A session ended since enable() began: that logout owns the subscription's cleanup. */
  | 'session-ended'
  /** The owner could not be stored, so the subscription is still unowned. */
  | 'unowned';

/**
 * The last step of enable(), as one critical section under the push lock:
 * confirm the subscription is still the registered one and that no session
 * ended since `session` was read, record `userId` as owner and settle a
 * pending logout cleanup. Nothing is written unless the outcome is
 * `committed`. Rejects only if `stillSubscribed` does.
 *
 * `stillSubscribed` is awaited inside the lock so that no other tab's cleanup
 * decision can fall between the check and the owner being recorded. It must be
 * a local browser lookup, never a network call, and it is given
 * COMMIT_LOOKUP_MS: a lookup that never settles must not keep the lock from
 * every other tab. Past that the commit rejects, like a failed lookup.
 *
 * A session that ended leaves the cleanup flag set, whatever its own cleanup
 * did: that cleanup may have run before this enable's subscription existed.
 */
export function commitPushEnable(
  userId: string,
  session: string,
  stillSubscribed: () => Promise<boolean>
): Promise<PushEnableOutcome> {
  return withPushLock(async () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const overdue = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error('Push subscription lookup timed out')),
        COMMIT_LOOKUP_MS
      );
    });
    let subscribed: boolean;
    try {
      subscribed = await Promise.race([stillSubscribed(), overdue]);
    } finally {
      clearTimeout(timer);
    }
    if (!subscribed) return 'gone';
    if (getPushSessionMark() !== session) {
      markPushCleanupPending();
      return 'session-ended';
    }
    if (!setPushOwner(userId)) {
      // Unowned, so a pending cleanup stays owed. (A reused subscription this
      // user already owned is still theirs.)
      if (getPushOwner() !== userId) return 'unowned';
    }
    clearPushCleanupPending();
    // A session end does not wait for the lock: if one landed during the
    // writes above, the owner and the flag are its to decide. Undo both.
    if (getPushSessionMark() !== session) {
      markPushCleanupPending();
      clearPushOwner();
      return 'session-ended';
    }
    return 'committed';
  });
}

/**
 * The browser half of a logout's push teardown: unsubscribe `subscription`
 * unless the endpoint is claimed (see `isPushEndpointClaimed`). It is a local
 * operation on an endpoint the outgoing account registered, so it needs no
 * credentials and runs whoever is signed in by now.
 *
 * The decision is one critical section under the push lock: read the claim,
 * then either start the unsubscribe or settle the flag, so the claim it reads
 * is never half of another tab's commit. The unsubscribe is started inside the
 * lock and awaited outside it. Known gap: until it resolves, another tab can
 * still look up the dying subscription; only this tab's enable() waits for it.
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
  let mark = '';
  // Wrapped in an object: a promise returned as-is would keep the lock held.
  const decision = await withPushLock(() => {
    mark = getPushSessionMark();
    if (isPushEndpointClaimed()) {
      // Held back by an enable in flight only: decided once it settles.
      if (getPushOwner() !== null) settleCleanupSince(mark);
      return null;
    }
    // No await between the check and the unsubscribe call.
    const dropping = subscription.unsubscribe();
    guardDrop = dropping; // enable() waits for this before reusing a subscription
    return { dropping };
  });
  if (!decision) return;
  try {
    await decision.dropping;
  } finally {
    if (guardDrop === decision.dropping) guardDrop = null;
  }
  await settlePushCleanup(mark);
}

/**
 * Undo a subscription whose enable() did not go through, unless `userId` is
 * recorded as its owner: then it is a subscription they already had, or one
 * another tab of theirs committed meanwhile. Decided under the push lock, so
 * that commit is seen whole. Never throws.
 */
export async function rollBackPushSubscription(
  subscription: Pick<PushSubscription, 'unsubscribe'>,
  userId: string
): Promise<void> {
  try {
    const decision = await withPushLock(() =>
      getPushOwner() === userId ? null : { dropping: subscription.unsubscribe() }
    );
    await decision?.dropping;
  } catch {
    // best effort
  }
}

/** Look up this browser's subscription and settle the cleanup owed for it. */
async function settlePushSubscription(): Promise<void> {
  if (!isPushSupported()) return;
  const mark = getPushSessionMark();
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) {
    await settlePushCleanup(mark);
    return;
  }
  await dropPushSubscriptionUnlessClaimed(subscription);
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
    await settlePushSubscription();
  } catch {
    // best effort: the flag stays, and the next page load tries again
  }
}

/**
 * Session-end hook (clearTokens: expiry as well as logout): fire-and-forget;
 * never throws and never blocks.
 *
 * Drops this browser's subscription without any network or auth: once the
 * browser unsubscribes, the push service answers 410 and the backend deletes
 * the row on its next send, so this works even after the session expired and
 * an authenticated DELETE would 401. Unlike the pending cleanup it does not
 * hold back for an enable in flight: that enable belongs to the session that
 * just ended, and the page may unload before it can fail and clean up.
 *
 * The pending cleanup flag stays until the subscription is gone, so a rejected
 * unsubscribe is retried on the next page load.
 */
export function endPushSession(): void {
  recordPushSessionEnd();
  void (async () => {
    try {
      await confirmPushSessionEnd();
      if (!isPushSupported()) return;
      const mark = getPushSessionMark();
      const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const dropping = subscription.unsubscribe();
        guardDrop = dropping; // enable() waits for this before reusing a subscription
        try {
          await dropping;
        } finally {
          if (guardDrop === dropping) guardDrop = null;
        }
      }
      await settlePushCleanup(mark);
    } catch {
      // best effort: the flag stays, and the next page load tries again
    }
  })();
}
