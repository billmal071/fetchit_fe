'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getApiErrorMessage, readStoredSession, type ApiError } from '@/lib/api-client';
import { useCurrentUser } from '@/hooks/use-user';
import {
  PUSH_CLEANUP_KEY,
  PUSH_OWNER_KEY,
  forgetPushOwner,
  getPushOwner,
  holdPushRecovery,
  isPushCleanupPending,
  onPushRemoved,
  removePushSubscription,
  removePushSubscriptionAt,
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
  // What a Turn off in this tab was allowed to remove and could not. The
  // failed removal dropped the owner marker, so this is what lets a retry act.
  const failedTurnOff = useRef<{ userId: string; endpoint: string } | null>(null);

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

  // A removal confirmed in this tab (recovery, a session end), or the marker or
  // flag changing in another, may have taken the subscription away: re-read,
  // and only ever move from on to off. A subscription still ours stays on.
  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    const recheck = async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
        const existing = await registration?.pushManager.getSubscription();
        if (existing && ownsPushSubscription(userId)) return;
      } catch {
        // cannot tell: leave the switch as it is
        return;
      }
      if (!cancelled) setBrowserState((state) => (state === 'subscribed' ? 'unsubscribed' : state));
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === PUSH_OWNER_KEY || event.key === PUSH_CLEANUP_KEY) void recheck();
    };
    const stop = onPushRemoved(() => void recheck());
    window.addEventListener('storage', onStorage);
    return () => {
      cancelled = true;
      stop();
      window.removeEventListener('storage', onStorage);
    };
  }, [supported, userId]);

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
   * Verify, then name the owner: nothing protects the subscription from other
   * tabs while this runs (a logout or recovery there may remove it), so the
   * owner marker is written, and success reported, only after the backend
   * accepted the endpoint and a re-read shows it is still the browser's and
   * this user is still signed in. Anything else is a failed enable: remove
   * the subscription this attempt used (not one another tab made since), and
   * ask to try again.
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
      // This tab's own ownership check (a token refresh during the POST) stays
      // out until the owner is named or the attempt is cleaned up.
      const release = holdPushRecovery();
      let attempted: string | undefined;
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
        attempted = subscription.endpoint;
        // No await between this check and the request reading its token: the
        // endpoint is only ever registered as this user.
        if (readStoredSession().userId !== userId) throw new Error(RETRY_MESSAGE);
        await pushService.subscribe(subscriptionToBody(subscription, navigator.userAgent));
        const current = await registration.pushManager.getSubscription();
        // No await between these re-reads, naming the owner and reporting
        // success. Until here no other tab has seen this as anyone's.
        if (
          current?.endpoint !== subscription.endpoint ||
          readStoredSession().userId !== userId ||
          isPushCleanupPending() ||
          !setPushOwner(userId)
        ) {
          throw new Error(RETRY_MESSAGE);
        }
      } catch (error) {
        // Only what this attempt used. If that cannot be confirmed gone, it is
        // an unowned subscription like any other: remove whatever is there.
        if (attempted && !(await removePushSubscriptionAt(attempted)))
          await removePushSubscription();
        setBrowserState('unsubscribed');
        throw error;
      } finally {
        release();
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
      const endpoint = (await registration?.pushManager.getSubscription())?.endpoint;
      // Who this click acts for: the account this tab shows, while the stored
      // session is still theirs. Read after the lookup, with no await before
      // the DELETE reads its token or the marker is touched.
      const stored = readStoredSession().userId;
      const actingFor = userId && stored === userId ? userId : null;
      if (endpoint) {
        const owner = getPushOwner();
        // This click retries a removal of this very endpoint, and nobody has
        // been named as an owner since.
        const retry =
          owner === null &&
          failedTurnOff.current?.userId === actingFor &&
          failedTurnOff.current?.endpoint === endpoint;
        // Only a subscription whose owner marker names that account. One made
        // by a successor (another account signed in from another tab), or one
        // with no owner yet, is not this click's to turn off: nothing is sent
        // and nothing removed, and the switch just stops showing it as on.
        if (actingFor === null || (owner !== actingFor && !retry)) {
          setBrowserState(Notification.permission === 'denied' ? 'denied' : 'unsubscribed');
          return;
        }
        // Only the subscription this click looked at. The DELETE is best
        // effort and nothing waits for it: an endpoint the browser dropped is
        // dead at the push service whatever the backend still holds.
        void pushService.unsubscribe(endpoint).catch(() => undefined);
        if (!(await removePushSubscriptionAt(endpoint))) {
          failedTurnOff.current = { userId: actingFor, endpoint };
          throw new Error('Could not turn off browser notifications.');
        }
      } else if (actingFor !== null) {
        // Nothing in the browser to remove. A marker still naming this user is
        // stale: left behind, another tab would show the next endpoint as
        // enabled before its POST succeeded. Look again first: an enable in
        // another tab may have committed since the lookup, under the same
        // marker value.
        const later = await registration?.pushManager.getSubscription();
        if (!later) forgetPushOwner(actingFor);
      }
      setBrowserState('unsubscribed');
      toast.success('Browser notifications turned off');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not turn off browser notifications.'));
    } finally {
      setBusy(false);
    }
  }, [userId]);

  return { status, busy, enable, disable };
}
