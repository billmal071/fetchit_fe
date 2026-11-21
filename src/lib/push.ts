import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/auth';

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

/** Path of the service worker served from /public; registered at the site root. */
export const SERVICE_WORKER_URL = '/sw.js';

/** Decode a base64url VAPID public key into the bytes `pushManager.subscribe` wants. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

/** True when the browser can register a worker, push, and show notifications. */
export function isPushSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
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
  if (userAgent) body.userAgent = userAgent;
  return body;
}

/**
 * Best-effort teardown for logout: tell the server to forget this browser's
 * endpoint, then drop the browser subscription. Must run while the auth token
 * is still set. Never throws and gives up after `timeoutMs` so logout is never
 * blocked by it.
 */
export async function teardownPushSubscription(timeoutMs = 3000): Promise<void> {
  if (!isPushSupported()) return;
  const work = (async () => {
    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    try {
      await pushService.unsubscribe(subscription.endpoint);
    } catch {
      // best effort: still drop the browser subscription below
    }
    await subscription.unsubscribe();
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
