'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage, readStoredSession, type ApiError } from '@/lib/api-client';
import { useCurrentUser } from '@/hooks/use-user';
import {
  getPushOwner,
  isPushCleanupPending,
  removePushSubscription,
  setPushOwner,
} from '@/lib/push-session';
import {
  SERVICE_WORKER_URL,
  isPushSupported,
  pushService,
  subscriptionToBody,
  urlBase64ToUint8Array,
  type PushConfig,
} from '@/lib/push';

export type PushStatus =
  | 'unsupported'
  | 'disabled-by-server'
  | 'denied'
  | 'subscribed'
  | 'unsubscribed'
  | 'loading';

export const pushKeys = { config: ['push', 'config'] as const };

const subscribeNoop = () => () => undefined;

const RETRY_MESSAGE = 'Could not enable browser notifications. Please try again.';

/**
 * True while this browser's subscription is provably `userId`'s: they are the
 * account the stored tokens name, the owner marker names them, and no removal
 * is pending. Synchronous, so callers can act on it in the same tick.
 */
const ownsPushSubscription = (userId: string | undefined): userId is string =>
  Boolean(userId) &&
  readStoredSession().userId === userId &&
  getPushOwner() === userId &&
  !isPushCleanupPending();

export function usePushNotifications() {
  // false on the server and during hydration, then the real value: keeps the
  // first client render identical to the server HTML.
  const supported = useSyncExternalStore(subscribeNoop, isPushSupported, () => false);
  const currentUser = useCurrentUser();
  const userId = currentUser.data?.id;
  const userPending = currentUser.isLoading;
  const config = useQuery<PushConfig, ApiError>({
    queryKey: pushKeys.config,
    queryFn: () => pushService.getConfig(),
    enabled: supported,
    staleTime: 5 * 60 * 1000,
  });

  const [browserState, setBrowserState] = useState<
    'checking' | 'denied' | 'subscribed' | 'unsubscribed'
  >('checking');
  const [busy, setBusy] = useState(false);
  const rebound = useRef(false);

  // Read-only inspection of existing state: never prompts for permission.
  useEffect(() => {
    if (!supported || userPending) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
        const existing = await registration?.pushManager.getSubscription();
        if (cancelled) return;
        // A subscription made by someone else, or on its way out, is not this user's.
        if (existing && ownsPushSubscription(userId)) setBrowserState('subscribed');
        else if (Notification.permission === 'denied') setBrowserState('denied');
        else setBrowserState('unsubscribed');
      } catch {
        if (!cancelled)
          setBrowserState(Notification.permission === 'denied' ? 'denied' : 'unsubscribed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supported, userPending, userId]);

  // The browser may hold a subscription from a previous session on this
  // device. Re-POST it once per mount so the server rebinds the endpoint to the
  // user who is logged in now. Idempotent server-side; errors are swallowed.
  const canRebind =
    supported &&
    Boolean(userId) &&
    browserState === 'subscribed' &&
    Boolean(config.data?.enabled && config.data.publicKey);
  useEffect(() => {
    if (!canRebind || rebound.current) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    rebound.current = true;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
        const existing = await registration?.pushManager.getSubscription();
        // Never adopt a subscription someone else made. No await between this
        // check and the request reading its token.
        if (!existing || !ownsPushSubscription(userId)) return;
        await pushService.subscribe(subscriptionToBody(existing, navigator.userAgent));
      } catch {
        // best effort
      }
    })();
  }, [canRebind, userId]);

  let status: PushStatus;
  if (!supported) status = 'unsupported';
  else if (browserState === 'subscribed')
    // Always let the user turn push off, even if the config call failed or push
    // was disabled server-side.
    status = 'subscribed';
  else if (config.isLoading || browserState === 'checking') status = 'loading';
  else if (config.data && (!config.data.enabled || !config.data.publicKey))
    status = 'disabled-by-server';
  else if (config.isError) status = 'disabled-by-server';
  else if (browserState === 'denied') status = 'denied';
  else status = browserState;

  /**
   * Must be called from a user click: it is what triggers the permission prompt.
   *
   * Verify-after-write: nothing protects the subscription while this runs (a
   * logout or recovery in any tab may remove it), so it only reports success
   * after re-reading that the subscription it registered is still this
   * user's. Anything else is a failed enable: remove, and ask to try again.
   */
  const enable = useCallback(async () => {
    const publicKey = config.data?.publicKey;
    if (!isPushSupported() || !config.data?.enabled || !publicKey) return;
    if (!userId) {
      toast.error('Could not enable browser notifications.');
      return;
    }
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setBrowserState(permission === 'denied' ? 'denied' : 'unsubscribed');
        toast.error(
          permission === 'denied'
            ? 'Notifications are blocked. Allow them in your browser settings to enable this.'
            : 'Notification permission was not granted.'
        );
        return;
      }
      const registration = await navigator.serviceWorker.register(SERVICE_WORKER_URL);
      await navigator.serviceWorker.ready;
      try {
        let subscription = await registration.pushManager.getSubscription();
        // Only this user's own subscription is reused; anything else goes first.
        if (isPushCleanupPending() || (subscription && !ownsPushSubscription(userId))) {
          if (!(await removePushSubscription())) throw new Error(RETRY_MESSAGE);
          subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
        // The marker goes first, so a recovery during the POST sees an owned
        // subscription. No await between the checks and the request reading
        // its token: the endpoint is only ever registered as this user.
        if (readStoredSession().userId !== userId || !setPushOwner(userId)) {
          throw new Error(RETRY_MESSAGE);
        }
        await pushService.subscribe(subscriptionToBody(subscription, navigator.userAgent));
        const current = await registration.pushManager.getSubscription();
        // No await between these re-reads and reporting success.
        if (current?.endpoint !== subscription.endpoint || !ownsPushSubscription(userId)) {
          throw new Error(RETRY_MESSAGE);
        }
      } catch (error) {
        await removePushSubscription();
        setBrowserState('unsubscribed');
        throw error;
      }
      setBrowserState('subscribed');
      toast.success('Browser notifications enabled');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not enable browser notifications.'));
    } finally {
      setBusy(false);
    }
  }, [config.data, userId]);

  const disable = useCallback(async () => {
    if (!isPushSupported()) return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) await pushService.unsubscribe(subscription.endpoint);
      if (!(await removePushSubscription())) {
        throw new Error('Could not turn off browser notifications.');
      }
      setBrowserState('unsubscribed');
      toast.success('Browser notifications turned off');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not turn off browser notifications.'));
    } finally {
      setBusy(false);
    }
  }, []);

  return { status, busy, enable, disable };
}
