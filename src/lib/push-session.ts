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

/**
 * The user whose enable() is in flight, in memory only. enable() takes several
 * async steps (permission, registration, a POST) before it records the owner,
 * and the ownership guard must not drop the subscription it is binding in the
 * meantime.
 */
let enablingFor: string | null = null;

export function beginPushEnable(userId: string): void {
  enablingFor = userId;
}

export function endPushEnable(): void {
  enablingFor = null;
}

export function isPushEnableInProgress(userId: string): boolean {
  return enablingFor === userId;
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
