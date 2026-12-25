import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import {
  SERVICE_WORKER_URL,
  beginPushRemoval,
  isPushSupported,
  removePushSubscription,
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
 * Push teardown for an explicit logout. Never throws and gives up waiting
 * after `timeoutMs` so logout is never blocked by it.
 *
 * Two independent halves:
 *
 *  - Browser: `removePushSubscription()`, unconditionally. It does not depend
 *    on the DELETE below or on who holds the session by now. It is begun
 *    before any async step, so if this tab is closed or navigated first, the
 *    next page load finishes it.
 *  - Server, best effort: an authenticated DELETE of the endpoint, sent only
 *    while `stillOwned()` says the stored credentials are still the outgoing
 *    account's. It never goes out with a successor's token. If it fails, the
 *    server keeps a dead endpoint until its next send is rejected.
 */
export async function teardownPushSubscription(
  timeoutMs = 3000,
  stillOwned: () => boolean = () => true
): Promise<void> {
  beginPushRemoval();
  const work = (async () => {
    let forgetting: Promise<unknown> | undefined;
    try {
      const registration = isPushSupported()
        ? await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL)
        : undefined;
      const subscription = await registration?.pushManager.getSubscription();
      // No await between the ownership check and the request reading its token.
      if (subscription && stillOwned()) {
        forgetting = pushService.unsubscribe(subscription.endpoint).catch(() => undefined);
      }
    } catch {
      // the lookup failed: the removal below keeps the flag for the next load
    }
    await Promise.all([removePushSubscription(), forgetting]);
  })();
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
