/**
 * Browser-side bookkeeping that ties a push subscription to the user who made
 * it. Dependency-free on purpose: api-client imports this from clearTokens(),
 * so it must never import api-client (directly or via lib/push).
 */

/** Path of the service worker served from /public; registered at the site root. */
export const SERVICE_WORKER_URL = '/sw.js';

/**
 * localStorage key holding the record of who owns this browser's push
 * subscription: see `PushOwnerRecord`.
 */
export const PUSH_OWNER_KEY = 'push:owner';

/** True when the browser can register a worker, push, and show notifications. */
export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/**
 * Who owns this browser's push subscription. Ownership is of one subscription
 * (its endpoint), by one user, recorded in one session. Every step that
 * unsubscribes or clears the record reads all three, under the push lock, and
 * acts only on what the acting session owns: a record for another endpoint
 * says nothing about the subscription at hand, a record committed after a
 * session ended is the successor's, never that session's to clear, and a
 * record from before the last session end is nobody's any more (every session
 * end voids the owner; one that survives it was written across that end).
 *
 * Stored as JSON `{u, e, s}`. Older builds stored the bare user id: still
 * read, as an owner of unknown endpoint and session, never written.
 */
export interface PushOwnerRecord {
  user: string;
  /** The subscription's endpoint; null when unknown (a record from an older build). */
  endpoint: string | null;
  /** `getPushSessionStamp()` when it was recorded; null when unknown. */
  stamp: number | null;
}

function readRawOwner(): string | null {
  try {
    return localStorage.getItem(PUSH_OWNER_KEY);
  } catch {
    return null;
  }
}

function parseOwner(raw: string | null): PushOwnerRecord | null {
  if (!raw) return null;
  if (raw.startsWith('{')) {
    try {
      const value: unknown = JSON.parse(raw);
      const { u, e, s } = value as { u?: unknown; e?: unknown; s?: unknown };
      if (typeof u !== 'string' || !u) return null;
      return {
        user: u,
        endpoint: typeof e === 'string' ? e : null,
        stamp: typeof s === 'number' ? s : null,
      };
    } catch {
      return null;
    }
  }
  return { user: raw, endpoint: null, stamp: null };
}

export function getPushOwnerRecord(): PushOwnerRecord | null {
  return parseOwner(readRawOwner());
}

/** The user recorded as owner, whatever the endpoint. For display; destructive steps compare the record. */
export function getPushOwner(): string | null {
  return getPushOwnerRecord()?.user ?? null;
}

/** True when `record` can be the record of the subscription at `endpoint`. */
function names(record: PushOwnerRecord, endpoint: string): boolean {
  return record.endpoint === null || record.endpoint === endpoint;
}

/** False for a record stamped before the last session end: that end voided it. */
function isCurrent(record: PushOwnerRecord): boolean {
  return record.stamp === null || record.stamp >= getPushSessionStamp();
}

/** True when `userId` is recorded, in the current session, as the owner of the subscription at `endpoint`. */
export function ownsPushSubscription(userId: string, endpoint: string): boolean {
  const record = getPushOwnerRecord();
  return record !== null && record.user === userId && isCurrent(record) && names(record, endpoint);
}

/**
 * Records `userId` as owner of the subscription at `endpoint`, in the current
 * session. False when the write failed, so the subscription is still unowned.
 */
export function setPushOwner(userId: string, endpoint: string | null = null): boolean {
  return writePushOwner(userId, endpoint, getPushSessionStamp());
}

function writePushOwner(userId: string, endpoint: string | null, stamp: number): boolean {
  try {
    localStorage.setItem(PUSH_OWNER_KEY, JSON.stringify({ u: userId, e: endpoint, s: stamp }));
    return true;
  } catch {
    // storage unavailable: the guard will treat the subscription as unowned
    return false;
  }
}

/** Unconditional. Only for a caller that just decided, under the push lock, that the record is its own. */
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
 * shared slot of older builds (`<userId>:<epoch ms>:<tab token>`). It is still
 * honoured, and still written alongside the tab's own key, only so that a tab
 * running an older build during a rollout sees an enable in flight here. A
 * tab removes it only while it holds that tab's own value.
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
const TAB_TOKEN = `t${Math.random().toString(36).slice(2, 10)}`;
const OWN_LEASE_KEY = `${PUSH_ENABLING_KEY}:${TAB_TOKEN}`;
let leaseRenewal: ReturnType<typeof setInterval> | null = null;

/**
 * Lease writes take no lock: beginPushEnable() must stay synchronous (it runs
 * inside the click, before the permission prompt), and a tab only ever writes
 * its own key, so there is nothing for two tabs to race on.
 */
function writeLease(userId: string): void {
  try {
    const stamped = `${userId}:${Date.now()}`;
    localStorage.setItem(OWN_LEASE_KEY, stamped);
    localStorage.setItem(PUSH_ENABLING_KEY, `${stamped}:${TAB_TOKEN}`);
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

/** What an enable() began under, read before its first await: see `beginPushEnable`. */
export interface PushEnableStart {
  /** `getPushSessionMark()` at that moment. */
  session: string;
  /** The stored owner record at that moment, as stored. */
  owner: string | null;
}

export function beginPushEnable(userId: string): PushEnableStart {
  const start = { session: getPushSessionMark(), owner: readRawOwner() };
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
  return start;
}

export function endPushEnable(): void {
  enablingFor = null;
  stopLeaseRenewal();
  try {
    localStorage.removeItem(OWN_LEASE_KEY);
    // The shared slot may hold another tab's lease by now; only remove our own.
    if (localStorage.getItem(PUSH_ENABLING_KEY)?.endsWith(`:${TAB_TOKEN}`)) {
      localStorage.removeItem(PUSH_ENABLING_KEY);
    }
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

/** True while an enable() is in flight in any tab, for any user. */
export function isAnyPushEnableInProgress(): boolean {
  return enablingFor !== null || leaseHolders().length > 0;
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

/**
 * localStorage key rewritten each time a session ends in any tab, with
 * `<stamp>:<random>`. The stamp only ever grows, so it orders session ends:
 * see `getPushSessionStamp`.
 */
export const PUSH_SESSION_END_KEY = 'push:session-end';

/** Session ends seen by this tab; also covers a browser whose storage is unavailable. */
let sessionEnds = 0;

function readSessionEnd(): string | null {
  try {
    return localStorage.getItem(PUSH_SESSION_END_KEY);
  } catch {
    return null;
  }
}

function stampOf(sessionEnd: string | null): number {
  const stamp = Number.parseInt(sessionEnd ?? '', 10);
  return Number.isFinite(stamp) ? stamp : 0;
}

/**
 * The stamp of the last session end recorded in any tab (0 before the first).
 * An owner record carries the stamp it was committed under, so a session end
 * with stamp N can tell a record of the session it ended (stamp below N) from
 * one a later session committed (N or above).
 */
export function getPushSessionStamp(): number {
  return stampOf(readSessionEnd());
}

/**
 * Record that a session is ending (logout, or the credentials being cleared),
 * and return its stamp. An enable() that began before this must not finish as
 * that session's: see `getPushSessionMark`.
 */
export function notePushSessionEnd(): number {
  sessionEnds += 1;
  // The clock, but never at or below the stamp already there (a clock set back).
  const stamp = Math.max(Date.now(), getPushSessionStamp() + 1);
  try {
    localStorage.setItem(
      PUSH_SESSION_END_KEY,
      `${stamp}:${Math.random().toString(36).slice(2, 10)}`
    );
  } catch {
    // storage unavailable: only this tab's enable sees it
  }
  return stamp;
}

/**
 * A value that changes whenever a session ends in any tab. enable() reads it
 * before its first await and again before recording the owner: a different
 * value means a logout began in between, and that logout owns the cleanup.
 */
export function getPushSessionMark(): string {
  return `${sessionEnds}|${readSessionEnd() ?? ''}`;
}

/** The session stamp inside a value of `getPushSessionMark`. */
function stampOfMark(mark: string): number {
  return stampOf(mark.slice(mark.indexOf('|') + 1));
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
function settlePushCleanup(mark: string): Promise<void> {
  return withPushLock(() => settleCleanupSince(mark));
}

/** A session that ended, as captured in the instant it ended: see `recordPushSessionEnd`. */
export interface EndedPushSession {
  /** The stamp this session end wrote. */
  stamp: number;
  /** The user recorded as owner when it ended; null when nobody was. */
  user: string | null;
}

/**
 * True when `record` was left by the session `ended` (or an earlier one), so
 * that session's end may clear it and remove its subscription. A record
 * committed under that end's stamp or a later one is a successor's. A record
 * from an older build has no stamp, so it cannot be placed: it counts as the
 * ended session's unless it names a user other than the one that session had
 * recorded. Erring that way costs a successor on an older build its
 * subscription; the other way leaves the outgoing account's bound.
 */
function isOfEndedSession(record: PushOwnerRecord, ended: EndedPushSession): boolean {
  if (record.stamp !== null) return record.stamp < ended.stamp;
  return ended.user === null || record.user === ended.user;
}

/**
 * The synchronous half of a session end (logout, expiry): capture who owned
 * the subscription, then write the session mark, the pending cleanup flag and
 * clear the owner. Blind writes, in that order, with no lock: the callers
 * cannot wait (clearTokens is synchronous, and the tab may be gone a moment
 * later). The owner cleared here is the ending session's by definition: the
 * credentials every tab shares are being dropped in this same turn.
 *
 * Everything this session end does later, after any await, goes by the
 * returned identity and not by what storage holds then: another account may
 * have signed in and committed its own owner in the meantime.
 */
export function recordPushSessionEnd(): EndedPushSession {
  const user = getPushOwner();
  const stamp = notePushSessionEnd();
  if (isPushSupported()) markPushCleanupPending();
  clearPushOwner();
  return { stamp, user };
}

/**
 * The second half of a session end, under the push lock: write the flag again,
 * and clear the owner if it is still that session's. A commit that was in its
 * critical section when the session ended may not have seen the mark and may
 * have written over the first, unlocked writes. An owner a later session
 * committed, however long this tab waited for the lock, is left alone.
 */
export function confirmPushSessionEnd(ended: EndedPushSession): Promise<void> {
  return withPushLock(() => {
    if (isPushSupported()) markPushCleanupPending();
    const owner = getPushOwnerRecord();
    if (owner && isOfEndedSession(owner, ended)) clearPushOwner();
  });
}

/** How long a critical section waits for the browser's own subscription lookup. */
const LOOKUP_MS = 5000;

/** `lookup`, rejected after LOOKUP_MS: one that never settles must not keep the lock from every other tab. */
async function withinLookupTime<T>(lookup: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const overdue = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Push subscription lookup timed out')), LOOKUP_MS);
  });
  try {
    return await Promise.race([lookup, overdue]);
  } finally {
    clearTimeout(timer);
  }
}

async function lookUpSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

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
 * ended since `session` was read, record `userId` as owner of `endpoint` and
 * settle a pending logout cleanup. Nothing is written unless the outcome is
 * `committed`. Rejects only if `stillSubscribed` does.
 *
 * `stillSubscribed` is awaited inside the lock so that no other tab's cleanup
 * decision can fall between the check and the owner being recorded. It must be
 * a local browser lookup, never a network call, and it is given LOOKUP_MS.
 * Past that the commit rejects, like a failed lookup.
 *
 * The record carries the stamp of `session`, the session the enable began in,
 * not of whatever session is current at the write. If a session end lands
 * during the writes, the record is plainly that ended session's to every tab,
 * even if this one dies before it can undo it.
 *
 * A session that ended leaves the cleanup flag set, whatever its own cleanup
 * did: that cleanup may have run before this enable's subscription existed.
 */
export function commitPushEnable(
  userId: string,
  session: string,
  endpoint: string,
  stillSubscribed: () => Promise<boolean>
): Promise<PushEnableOutcome> {
  return withPushLock(async () => {
    if (!(await withinLookupTime(stillSubscribed()))) return 'gone';
    if (getPushSessionMark() !== session) {
      markPushCleanupPending();
      return 'session-ended';
    }
    const stamp = stampOfMark(session);
    if (!writePushOwner(userId, endpoint, stamp)) {
      // Unowned, so a pending cleanup stays owed. (A reused subscription this
      // user already owned is still theirs.)
      if (!ownsPushSubscription(userId, endpoint)) return 'unowned';
    }
    clearPushCleanupPending();
    // A session end does not wait for the lock: if one landed during the
    // writes above, the owner and the flag are its to decide. Undo both. The
    // lock is still held, so the record is the one written here, unless that
    // session end already cleared it.
    if (getPushSessionMark() !== session) {
      markPushCleanupPending();
      const owner = getPushOwnerRecord();
      const written = owner?.user === userId && (owner.stamp === null || owner.stamp <= stamp);
      if (written) clearPushOwner();
      return 'session-ended';
    }
    return 'committed';
  });
}

type Verdict =
  /** Unsubscribe it. */
  | 'drop'
  /** Leave it, and whatever cleanup was pending is done: its owner is recorded. */
  | 'settled'
  /** Leave it, and leave the pending cleanup flag as it is. */
  | 'hold';

/**
 * The one place a browser subscription is removed. As one critical section
 * under the push lock: look up the browser's current subscription, read the
 * owner record, let `judge` decide, and start the unsubscribe. There is no
 * await between the record being read and `unsubscribe()` being called, with
 * or without the Web Locks API, and the subscription judged is the one the
 * browser holds at that moment, never one looked up before a wait.
 *
 * The unsubscribe is started inside the lock and awaited outside it. Known
 * gap: until it resolves, another tab can still look up the dying
 * subscription; only this tab's enable() waits for it.
 *
 * The pending cleanup flag is cleared once nothing is left to remove: there is
 * no subscription, it was removed, or the verdict was `settled`. Never when a
 * session ended since the section began: that logout's cleanup is still owed.
 * Rejects when the lookup or the unsubscribe does; the flag then stays.
 */
async function settleSubscription(
  judge: (current: PushSubscription, owner: PushOwnerRecord | null) => Verdict
): Promise<void> {
  if (!isPushSupported()) return;
  let mark = '';
  // Wrapped in an object: a promise returned as-is would keep the lock held.
  const decision = await withPushLock(async () => {
    mark = getPushSessionMark();
    const current = await withinLookupTime(lookUpSubscription());
    // No await from here to the unsubscribe call.
    const verdict = current ? judge(current, getPushOwnerRecord()) : 'settled';
    if (verdict === 'settled') settleCleanupSince(mark);
    if (!current || verdict !== 'drop') return null;
    const dropping = current.unsubscribe();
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
 * The browser half of a session end: remove the subscription the ended
 * session left, unless a later session owns it by now. Local, so it needs no
 * credentials and runs whoever is signed in.
 *
 * `holdForEnable` (explicit logout): an enable in flight in any tab postpones
 * the removal. It is not ownership yet, so the flag stays: if that enable
 * fails, it or the next page load finishes the cleanup; if it succeeds, it
 * clears the flag itself. Without it (the credentials were cleared under a
 * running page), an enable in flight is taken to be the ended session's, and
 * the page may unload before it can fail and clean up. Known gap: if it is a
 * successor's instead, that enable fails at its commit and has to be retried.
 */
export function dropEndedPushSubscription(
  ended: EndedPushSession,
  holdForEnable: boolean
): Promise<void> {
  return settleSubscription((current, owner) => {
    // A successor's record, still valid (no later session end voided it), of this subscription.
    const adopted = owner !== null && !isOfEndedSession(owner, ended) && isCurrent(owner);
    if (adopted && names(owner, current.endpoint)) return 'settled';
    return holdForEnable && isAnyPushEnableInProgress() ? 'hold' : 'drop';
  });
}

/**
 * Undo a subscription whose enable() did not go through. `start` is what that
 * enable began under, `created` whether it made the subscription or found it.
 * Never throws.
 *
 * Removed unless the browser's current subscription is no longer that one, or
 * the owner record names it and is either
 *  - one committed while this enable ran (not the record it began under):
 *    somebody's commit of this very subscription, another tab of this user or
 *    another account that took the browser over. A failed enable is not its
 *    owner, whoever that is; or
 *  - `userId`'s from before: a subscription they already had. A record that
 *    names no endpoint (an older build's) cannot be told from a stale one, so
 *    it only keeps a subscription this enable found, not one it created.
 * A record for another endpoint, or from before the last session end, is
 * stale and protects nothing.
 *
 * If the removal cannot be decided or fails, the cleanup is recorded as owed,
 * so enable() and the next page load retry it.
 */
export async function rollBackPushSubscription(
  subscription: Pick<PushSubscription, 'endpoint'>,
  userId: string,
  start: PushEnableStart,
  created: boolean
): Promise<void> {
  try {
    await settleSubscription((current, owner) => {
      if (current.endpoint !== subscription.endpoint) return 'hold';
      if (owner && isCurrent(owner) && names(owner, current.endpoint)) {
        if (readRawOwner() !== start.owner) return 'hold';
        if (owner.user === userId && (owner.endpoint !== null || !created)) return 'hold';
      }
      return 'drop';
    });
  } catch {
    markPushCleanupPending();
  }
}

/**
 * Finish a logout's push teardown that did not complete (flag still set). Run
 * on every page load, signed in or not, so it also covers pages without the
 * dashboard's ownership guard (the onboarding picker, the auth pages). Never
 * throws.
 *
 * A subscription whose owner is recorded was adopted: it stays, and the job is
 * settled. A record from before the last session end is not an adoption: it
 * was written across that session end by a tab that could not undo it, and it
 * goes with the subscription. An enable in flight in any tab only postpones
 * the removal.
 */
export async function finishPendingPushCleanup(): Promise<void> {
  try {
    if (!isPushCleanupPending()) return;
    await settleSubscription((current, owner) => {
      if (owner && !isCurrent(owner)) clearPushOwner();
      else if (owner && names(owner, current.endpoint)) return 'settled';
      return isAnyPushEnableInProgress() ? 'hold' : 'drop';
    });
  } catch {
    // best effort: the flag stays, and the next page load tries again
  }
}

/**
 * The ownership guard's step: remove a subscription that is not `userId`'s
 * (the previous user closed the tab without logging out), and the record of
 * whoever it was. Kept when `userId` owns it or is enabling push in any tab.
 * Nothing is touched once a session has ended since this call began: this
 * tab's user is then the one who left, and the browser is that session end's
 * and its successor's to sort out.
 */
export function dropForeignPushSubscription(userId: string): Promise<void> {
  const stamp = getPushSessionStamp();
  return settleSubscription((current, owner) => {
    if (getPushSessionStamp() !== stamp) return 'hold';
    if (isPushEnableInProgress(userId)) return 'hold';
    if (ownsPushSubscription(userId, current.endpoint)) return 'hold';
    // Another user's record, or this user's of a subscription that is gone.
    if (owner) clearPushOwner();
    return 'drop';
  });
}

/**
 * The browser half of the user turning push off: remove the subscription and
 * `userId`'s record of it, unless another user owns it by now.
 */
export function releasePushSubscription(userId: string): Promise<void> {
  return settleSubscription((current, owner) => {
    const theirs = owner !== null && owner.user !== userId && isCurrent(owner);
    if (theirs && names(owner, current.endpoint)) return 'hold';
    if (owner?.user === userId) clearPushOwner();
    return 'drop';
  });
}

/**
 * Session-end hook (clearTokens: expiry as well as logout): fire-and-forget;
 * never throws and never blocks.
 *
 * Drops this browser's subscription without any network or auth: once the
 * browser unsubscribes, the push service answers 410 and the backend deletes
 * the row on its next send, so this works even after the session expired and
 * an authenticated DELETE would 401.
 *
 * The pending cleanup flag stays until the subscription is gone, so a rejected
 * unsubscribe is retried on the next page load.
 */
export function endPushSession(): void {
  const ended = recordPushSessionEnd();
  void (async () => {
    try {
      await confirmPushSessionEnd(ended);
      await dropEndedPushSubscription(ended, false);
    } catch {
      // best effort: the flag stays, and the next page load tries again
    }
  })();
}
