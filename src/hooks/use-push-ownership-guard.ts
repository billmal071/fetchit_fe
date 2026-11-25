'use client';

import { useEffect, useRef } from 'react';
import { useCurrentUser } from '@/hooks/use-user';
import {
  clearPushOwner,
  dropBrowserPushSubscription,
  getPushOwner,
  isPushSupported,
  SERVICE_WORKER_URL,
} from '@/lib/push-session';

/**
 * If this browser holds a push subscription that was made by a different user
 * (e.g. the previous user closed the tab without logging out), drop it so the
 * new user does not receive the old user's notifications. Runs once per user
 * id per mount; errors are swallowed.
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
        if (getPushOwner() === userId) return;
        await dropBrowserPushSubscription();
        clearPushOwner();
      } catch {
        // best effort
      }
    })();
  }, [userId]);
}
