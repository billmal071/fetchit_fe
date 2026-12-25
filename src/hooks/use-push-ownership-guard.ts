'use client';

import { useEffect, useRef } from 'react';
import { useCurrentUser } from '@/hooks/use-user';
import { dropForeignPushSubscription, isPushSupported } from '@/lib/push-session';

/**
 * If this browser holds a push subscription that was made by a different user
 * (e.g. the previous user closed the tab without logging out), drop it so the
 * new user does not receive the old user's notifications. Runs once per user
 * id per mount; errors are swallowed.
 *
 * Cross-tab: the check and the unsubscribe are one step under the push lock
 * (see dropForeignPushSubscription), and an in-flight enable() publishes a
 * short-lived localStorage lease (see beginPushEnable) that this guard honours
 * in any tab.
 */
export function usePushOwnershipGuard(): void {
  const { data: user } = useCurrentUser();
  const userId = user?.id;
  const checked = useRef<string | null>(null);

  useEffect(() => {
    if (!userId || checked.current === userId) return;
    if (!isPushSupported() || Notification.permission !== 'granted') return;
    checked.current = userId;
    // Best effort. enable() waits for the unsubscribe before reusing a subscription.
    void dropForeignPushSubscription(userId).catch(() => undefined);
  }, [userId]);
}
