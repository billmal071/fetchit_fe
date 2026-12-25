'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isSessionStorageKey, readStoredSession } from '@/lib/api-client';
import { finishPendingPushCleanup } from '@/lib/push-session';
import { createSessionWatch } from '@/lib/session-watch';
import { userKeys } from '@/hooks/use-user';
import type { User } from '@/types/auth';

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
    });
    const stop = watch.start();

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

  // A logout whose push teardown did not finish (tab closed, navigated, or the
  // session handed over mid-way) left a flag behind. This component is on every
  // page, including the ones without the dashboard's ownership guard.
  useEffect(() => {
    void finishPendingPushCleanup();
  }, []);

  return null;
}
