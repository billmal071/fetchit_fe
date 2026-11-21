'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage, type ApiError } from '@/lib/api-client';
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

export function usePushNotifications() {
  const supported = isPushSupported();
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
    if (!supported) return;
    let cancelled = false;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
        const existing = await registration?.pushManager.getSubscription();
        if (cancelled) return;
        if (existing) setBrowserState('subscribed');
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
  }, [supported]);

  // The browser may hold a subscription from a previous session on this
  // device. Re-POST it once per mount so the server rebinds the endpoint to the
  // user who is logged in now. Idempotent server-side; errors are swallowed.
  const canRebind =
    supported &&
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
        if (!existing) return;
        await pushService.subscribe(subscriptionToBody(existing, navigator.userAgent));
      } catch {
        // best effort
      }
    })();
  }, [canRebind]);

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

  /** Must be called from a user click: it is what triggers the permission prompt. */
  const enable = useCallback(async () => {
    const publicKey = config.data?.publicKey;
    if (!isPushSupported() || !config.data?.enabled || !publicKey) return;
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
      const reused = await registration.pushManager.getSubscription();
      const subscription =
        reused ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));
      try {
        await pushService.subscribe(subscriptionToBody(subscription, navigator.userAgent));
      } catch (error) {
        // Don't leave a browser subscription the server doesn't know about, but
        // only if this call created it (a reused one may already be registered).
        if (!reused) await subscription.unsubscribe().catch(() => undefined);
        throw error;
      }
      setBrowserState('subscribed');
      toast.success('Browser notifications enabled');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not enable browser notifications.'));
    } finally {
      setBusy(false);
    }
  }, [config.data]);

  const disable = useCallback(async () => {
    if (!isPushSupported()) return;
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await pushService.unsubscribe(endpoint);
        await subscription.unsubscribe();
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
