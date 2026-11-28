'use client';

import { useEffect, useRef } from 'react';
import { useCurrentUser } from '@/hooks/use-user';
import {
  clearPushOwner,
  getPushOwner,
  isPushEnableInProgress,
  isPushSupported,
  setPushGuardDrop,
  SERVICE_WORKER_URL,
} from '@/lib/push-session';

/**
 * If this browser holds a push subscription that was made by a different user
 * (e.g. the previous user closed the tab without logging out), drop it so the
 * new user does not receive the old user's notifications. Runs once per user
 * id per mount; errors are swallowed.
 *
 * Cross-tab: an in-flight enable() publishes a short-lived localStorage lease
 * (see beginPushEnable) that this guard honours in any tab. A tab that opens
 * the lease-less window between enable()'s permission prompt and its first
 * await is the only remaining gap.
 */
export function usePushOwnershipGuard(): void {
  const { data: user } = useCurrentUser();
  const userId = user?.id;
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || checked.current === userId) return;
    if (!isPushSupported() || Notification.permission !== 'granted') return;
    checked.current = userId;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_URL);
        const existing = await registration?.pushManager.getSubscription();
        if (!existing) return;
        // Re-read at the last moment and unsubscribe the same tick: this check
        // is async, and the user may have enabled push since it started. An
        // enable() in flight (or finished) owns the subscription.
        if (getPushOwner() === userId || isPushEnableInProgress(userId)) return;
        const dropping = existing.unsubscribe();
        setPushGuardDrop(dropping); // enable() waits for this before reusing a subscription
        try {
          await dropping;
        } finally {
          setPushGuardDrop(null);
        }
        // Don't wipe an owner that enable() recorded while we were unsubscribing.
        if (getPushOwner() !== userId && !isPushEnableInProgress(userId)) clearPushOwner();
      } catch {
        // best effort
      }
    })();
  }, [userId]);
}
