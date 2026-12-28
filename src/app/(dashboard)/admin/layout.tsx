'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { AdminAccessProvider } from '@/app/components/dashboard/admin/admin-access';
import { AdminSidebar } from '@/app/components/dashboard/admin/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';
import { purgeAdminCache } from '@/hooks/use-admin';
import { useCurrentUser } from '@/hooks/use-user';
import { isSessionChangedError } from '@/lib/api-client';
import { dashboardForRole } from '@/lib/onboarding';
import { UserRole } from '@/types/auth';

/**
 * Admin shell — the same chrome as the other dashboards. The API enforces the
 * ADMIN role on every endpoint here; this guard only stops other roles from
 * landing on a page whose every request would 403.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Always re-read the account: a role changed in the database must not be
  // overruled by a `users/me` cached before the change.
  const { data: user, fetchStatus, isError, error, errorUpdateCount, refetch } = useCurrentUser({
    refetchOnMount: 'always',
  });
  // Gate on the first fresh read only. Later background refetches (focus,
  // reconnect, invalidation) must not blank the page the admin is working on.
  // A failed first read does not count: a cached admin shell must not render then.
  const status = (error as { statusCode?: number } | null)?.statusCode;
  // The role check was not answered: ApiClient refused to replay it because
  // another account signed in meanwhile (it reports 401, but the server denied
  // nothing). The result is discarded and the current account checked instead;
  // nothing is purged and nobody is sent to login.
  const isSuperseded = isError && isSessionChangedError(error);
  const isRejected = isError && !isSuperseded && (status === 401 || status === 403);
  // The refusal the automatic re-check below answers (its error count), or
  // null outside a superseded episode. A later refusal in the same episode has
  // a different count: the re-check ran and was refused too. That one settles
  // on a Retry panel instead of the spinner, and is not re-sent on its own.
  // The episode ends only on a settled result that is not a refusal: without a
  // cached account the re-check drops `error` while it is in flight, and that
  // gap must not start a new episode (and a new automatic re-check).
  const [firstRefusal, setFirstRefusal] = useState<number | null>(null);
  if (isSuperseded && firstRefusal === null) setFirstRefusal(errorUpdateCount);
  if (!isSuperseded && fetchStatus === 'idle' && firstRefusal !== null) setFirstRefusal(null);
  const isRefusedAgain =
    isSuperseded && fetchStatus === 'idle' && firstRefusal !== null && errorUpdateCount !== firstRefusal;
  const [confirmed, setConfirmed] = useState(false);
  if (!confirmed && user && fetchStatus === 'idle' && !isError) setConfirmed(true);
  const isChecking = !user || !confirmed || isRejected || isSuperseded;
  const isAdmin = user?.role?.toUpperCase() === UserRole.ADMIN;
  // The latest re-check failed without an answer (e.g. a 5xx) after an earlier
  // one confirmed the role. The account may have been demoted since, so the
  // shell stays but the page (applicant contact details, review notes) is
  // withheld until a check succeeds. A re-check that is merely in flight after
  // a success keeps the page; `isError` stays set while a retry is in flight.
  const isUnverified = confirmed && isError && !isRejected;
  // Sensitive documents are stricter still: they only open while the latest
  // role check has succeeded and none is pending.
  const access = {
    isVerified: confirmed && isAdmin && !isError && fetchStatus === 'idle',
    isError,
    retry: () => void refetch(),
  };

  useEffect(() => {
    // An explicit denial: drop cached applicant details and signed document links.
    if (isRejected) purgeAdminCache(queryClient);
  }, [isRejected, queryClient]);

  useEffect(() => {
    // Re-verify as whoever is signed in now, once per episode. That read starts
    // under the new account, so it is only refused the same way if the session
    // changes again; then the Retry panel takes over (`isRefusedAgain`).
    // Only the episode's first refusal is re-sent: `isSuperseded` also rises
    // again when a data-less re-check comes back refused.
    if (isSuperseded && errorUpdateCount === firstRefusal) void refetch();
  }, [isSuperseded, errorUpdateCount, firstRefusal, refetch]);

  useEffect(() => {
    if (isSuperseded) return;
    // Sign in again when there is no account to check, or the session is
    // rejected. A transient failure on a refetch keeps the admin where they are.
    if (isError && (!user || isRejected)) {
      router.replace('/login');
      return;
    }
    if (isChecking || isAdmin) return;
    router.replace(dashboardForRole(user?.role) ?? '/customer');
  }, [user, isChecking, isAdmin, isError, isRejected, isSuperseded, router]);

  // The first fresh read failed (e.g. 503) while a cached account exists: say
  // so and offer a retry. Admin content stays hidden until a read succeeds.
  // The same panel when a superseded check was re-sent and refused again.
  if ((isError && user && !confirmed && !isRejected && !isSuperseded) || isRefusedAgain) {
    return (
      <div className="bg-surface flex min-h-screen flex-col items-center justify-center gap-3 p-4 text-center">
        <p role="alert" className="text-sm">
          We could not verify your account. Check your connection and try again.
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="bg-brand rounded-md px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isChecking || !isAdmin) {
    return (
      <div className="bg-surface flex min-h-screen items-center justify-center">
        <Loader2 className="text-brand h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-brand-tint md:bg-surface-subtle">
      <AdminSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav profileHref="/admin" searchPlaceholder="Search handymen..." />
        <main className="flex-1 pb-24 md:pb-8">
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">
            {isUnverified ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <p role="alert" className="text-sm">
                  Couldn&apos;t verify your access. Check your connection and try again.
                </p>
                <button
                  type="button"
                  onClick={access.retry}
                  disabled={fetchStatus === 'fetching'}
                  className="bg-brand rounded-md px-4 py-2 text-sm text-white disabled:opacity-60"
                >
                  {fetchStatus === 'fetching' ? 'Checking…' : 'Retry'}
                </button>
              </div>
            ) : (
              <AdminAccessProvider value={access}>{children}</AdminAccessProvider>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
