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

export function setPushOwner(userId: string): void {
  try {
    localStorage.setItem(PUSH_OWNER_KEY, userId);
  } catch {
    // storage unavailable: the guard will treat the subscription as unowned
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

export function beginPushEnable(userId: string): void {
  enablingFor = userId;
  try {
    ownLease = `${userId}:${Date.now()}:${TAB_TOKEN}`;
    localStorage.setItem(PUSH_ENABLING_KEY, ownLease);
  } catch {
    // storage unavailable: only this tab is protected
  }
}

export function endPushEnable(): void {
  enablingFor = null;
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

export function isPushEnableInProgress(userId: string): boolean {
  if (enablingFor === userId) return true;
  try {
    const lease = localStorage.getItem(PUSH_ENABLING_KEY);
    if (!lease) return false;
    // `<userId>:<ms>` (legacy) or `<userId>:<ms>:t<token>`.
    const match = /^(.*?):(\d+)(?::t[a-z0-9]+)?$/.exec(lease);
    if (!match) return false;
    const ts = Number(match[2]);
    return match[1] === userId && Date.now() - ts < ENABLE_LEASE_MS;
  } catch {
    return false;
  }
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
  try {
    void dropBrowserPushSubscription();
  } catch {
    // ignore
  }
  clearPushOwner();
}
