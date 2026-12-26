'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isSessionStorageKey, readStoredSession } from '@/lib/api-client';
import { recoverPushSubscription } from '@/lib/push-session';
import { createSessionWatch } from '@/lib/session-watch';
import { userKeys } from '@/hooks/use-user';
import type { User } from '@/types/auth';

// The browser's push subscription must belong to whoever the stored tokens
// name; anything else is removed (see lib/push-session.ts).
const recoverPush = (): void => {
  void recoverPushSubscription(() => readStoredSession().userId);
};

// A full navigation, not the router: it unloads every mounted page and
// in-flight callback that belonged to the previous account.
const replaceLocation = (path: string): void => window.location.replace(path);

/**
 * Mounted once, under the query client. Drops this tab's state when the stored
 * session is signed out or handed to another account somewhere else; the rule
 * is documented in lib/session-watch.ts.
 */
export function SessionWatch({ navigate = replaceLocation }: { navigate?: (path: string) => void }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const watch = createSessionWatch({
      read: readStoredSession,
      cachedUserId: () => queryClient.getQueryData<User>(userKeys.me)?.id,
      dropCache: () => {
        void queryClient.cancelQueries();
        queryClient.clear();
      },
      navigate,
      pathname: () => window.location.pathname,
      // Sign-in, sign-out, handover or refresh, in this tab or another, and
      // the catch-up checks below.
      onSignal: recoverPush,
    });
    const stop = watch.start();
    // Every page load, in every tab, signed in or not.
    recoverPush();

    // Another tab wrote or removed the tokens.
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== null && event.storageArea !== window.localStorage) return;
      if (isSessionStorageKey(event.key)) watch.check();
    };
    // A tab restored from the back/forward cache, or one that was frozen in
    // the background, never saw the `storage` events it missed.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) watch.check();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') watch.check();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [queryClient, navigate]);

  return null;
}
