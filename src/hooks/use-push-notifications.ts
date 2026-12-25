'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage, type ApiError } from '@/lib/api-client';
import { useCurrentUser } from '@/hooks/use-user';
import {
  beginPushEnable,
  clearPushCleanupPending,
  clearPushOwner,
  endPushEnable,
  finishPendingPushCleanup,
  getPushOwner,
  getPushSessionMark,
  isPushCleanupPending,
  setPushOwner,
  waitForPushGuardDrop,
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
        // A subscription made by someone else is not this user's.
        if (existing && userId && getPushOwner() === userId) setBrowserState('subscribed');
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
    // Never adopt a subscription someone else made.
    if (!userId || getPushOwner() !== userId) return;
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

  /** Must be called from a user click: it is what triggers the permission prompt. */
  const enable = useCallback(async () => {
    const publicKey = config.data?.publicKey;
    if (!isPushSupported() || !config.data?.enabled || !publicKey) return;
    if (!userId) {
      toast.error('Could not enable browser notifications.');
      return;
    }
    // Before the first await, so the ownership guard leaves the subscription alone.
    beginPushEnable(userId);
    const session = getPushSessionMark();
    let succeeded = false;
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
      await waitForPushGuardDrop();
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
        // Don't leave a browser subscription the server doesn't know about. A
        // reused one may already be registered, so keep it only if this user
        // owns it; a leftover from someone else must not stay bound to them.
        if (!reused || getPushOwner() !== userId)
          await subscription.unsubscribe().catch(() => undefined);
        throw error;
      }
      // The registration request can outlive what protects the subscription
      // from another tab's cleanup (e.g. this tab was suspended and its lease
      // ran out). Only report success for a subscription that is still there;
      // no await between this check passing and the owner being recorded.
      const current = await registration.pushManager.getSubscription();
      if (current?.endpoint !== subscription.endpoint) {
        setBrowserState('unsubscribed');
        throw new Error('Could not enable browser notifications. Please try again.');
      }
      // A logout that began since enable() started (this tab or another) has
      // cleared the owner and owns the cleanup. A matching endpoint only says
      // the subscription is still there, not that it is still this session's.
      if (getPushSessionMark() !== session) {
        setBrowserState('unsubscribed');
        throw new Error('Could not enable browser notifications. Please try again.');
      }
      // Ownership is recorded: an interrupted logout's cleanup has nothing left
      // to remove. If the write failed the subscription is still unowned, so
      // the cleanup stays owed.
      if (setPushOwner(userId)) clearPushCleanupPending();
      succeeded = true;
      setBrowserState('subscribed');
      toast.success('Browser notifications enabled');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not enable browser notifications.'));
    } finally {
      endPushEnable();
      // This enable held off any logout cleanup while it ran. It did not go
      // through (failed, or permission was refused), so finish that cleanup
      // now instead of at the next page load.
      if (!succeeded && isPushCleanupPending()) void finishPendingPushCleanup();
      setBusy(false);
    }
  }, [config.data, userId]);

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
      clearPushOwner();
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
