import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import {
  SERVICE_WORKER_URL,
  confirmPushSessionEnd,
  dropEndedPushSubscription,
  isPushSupported,
  recordPushSessionEnd,
} from '@/lib/push-session';

export { SERVICE_WORKER_URL, isPushSupported };

/** Backend DTO limit (@MaxLength) for the userAgent field. */
const MAX_USER_AGENT_LENGTH = 512;

/** GET /push/config */
export interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

/** Body for POST /push/subscriptions. */
export interface PushSubscriptionBody {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userAgent?: string;
}

/** Decode a base64url VAPID public key into the bytes `pushManager.subscribe` wants. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

function bufferToBase64Url(buffer: ArrayBuffer | null): string | null {
  if (!buffer) return null;
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Map a browser PushSubscription to the API body. Uses getKey() so it does not
 * depend on toJSON() support. Throws if the subscription lacks its keys.
 */
export function subscriptionToBody(
  subscription: Pick<PushSubscription, 'endpoint' | 'getKey'>,
  userAgent?: string
): PushSubscriptionBody {
  const p256dh = bufferToBase64Url(subscription.getKey('p256dh'));
  const auth = bufferToBase64Url(subscription.getKey('auth'));
  if (!p256dh || !auth) throw new Error('Push subscription is missing encryption keys');
  const body: PushSubscriptionBody = { endpoint: subscription.endpoint, keys: { p256dh, auth } };
  if (userAgent) body.userAgent = userAgent.slice(0, MAX_USER_AGENT_LENGTH);
  return body;
}

/**
 * Best-effort teardown for logout: tell the server to forget this browser's
 * endpoint, then drop the browser subscription. Must run while the auth token
 * is still set. Never throws and gives up after `timeoutMs` so logout is never
 * blocked by it.
 *
 * The timeout does not cancel the work, and storage is shared with every tab,
 * so another account can sign in while it runs. The two steps are guarded by
 * what each one acts on:
 *
 *  - The DELETE is authenticated, so it is sent only while `stillOwned()` says
 *    the stored credentials are still the outgoing account's. It never goes
 *    out with a successor's token.
 *  - The browser unsubscribe is local, so it runs whoever holds the session,
 *    unless the browser's subscription was adopted since: the owner record
 *    then carries a session stamp at or above this logout's, which makes it
 *    the successor's (see `dropEndedPushSubscription`). An enable in flight
 *    holds it back too, whoever started it; the flag below stays until that
 *    settles. Skipping it on a credential change alone left the outgoing
 *    account's endpoint bound in this browser for the next person.
 *
 * A pending-cleanup flag is set before any async step and cleared when the
 * browser half settles. If this tab is closed, navigated or fails first, the
 * next page load finishes it (`finishPendingPushCleanup`).
 *
 * The decisions on shared storage (whose is the owner record, whose is the
 * subscription, is the cleanup settled) are taken under the cross-tab push
 * lock, against the identity of the session captured here before any await.
 */
export async function teardownPushSubscription(
  timeoutMs = 3000,
  stillOwned: () => boolean = () => true
): Promise<void> {
  // Before any async step: the owner is cleared, the cleanup is recorded as
  // owed, and an enable() the outgoing account still has in flight cannot
  // finish as theirs.
  const ended = recordPushSessionEnd();
  if (!isPushSupported()) return;
  const work = (async () => {
    // Requested now, awaited only before the browser half: the DELETE never
    // waits for another tab.
    const confirmed = confirmPushSessionEnd(ended).catch(() => undefined);
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    // No await between the ownership check and the request reading its token.
    if (subscription && stillOwned()) {
      try {
        await pushService.unsubscribe(subscription.endpoint);
      } catch {
        // best effort: still drop the browser subscription below
      }
    }
    await confirmed;
    // Looks the subscription up again, under the lock: the one found above
    // may have been replaced or adopted while the DELETE was in flight.
    await dropEndedPushSubscription(ended, true);
  })().catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  await Promise.race([work, timeout]);
  if (timer) clearTimeout(timer);
}

export const pushService = {
  /** GET /push/config */
  async getConfig(): Promise<PushConfig> {
    const response = await apiClient.get<ApiSuccessResponse<PushConfig>>('/push/config', {
      auth: true,
    });
    return response.data;
  },

  /** POST /push/subscriptions */
  async subscribe(body: PushSubscriptionBody): Promise<void> {
    await apiClient.post<ApiSuccessResponse<unknown>>('/push/subscriptions', body, { auth: true });
  },

  /** DELETE /push/subscriptions (idempotent) */
  async unsubscribe(endpoint: string): Promise<void> {
    await apiClient.deleteWithBody<ApiSuccessResponse<unknown>>(
      '/push/subscriptions',
      { endpoint },
      { auth: true }
    );
  },
};
