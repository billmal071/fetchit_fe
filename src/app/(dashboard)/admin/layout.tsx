'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { AdminSidebar } from '@/app/components/dashboard/admin/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';
import { NoticePage } from '@/app/components/dashboard/shell/notice-page';
import { purgeAdminCache } from '@/hooks/use-admin';
import { useAdminAccess } from '@/hooks/use-admin-console';
import { useCurrentUser } from '@/hooks/use-user';
import { permissionForPath } from '@/lib/admin-console';
import { dashboardForRole } from '@/lib/onboarding';
import { UserRole } from '@/types/auth';

/**
 * Admin shell — the same chrome as the other dashboards. The API enforces the
 * ADMIN role and the admin's permissions on every endpoint here; these guards only stop
 * people from landing on a page whose every request would 403.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const queryClient = useQueryClient();
  // Always re-read the account: a role changed in the database must not be
  // overruled by a `users/me` cached before the change.
  const { data: user, fetchStatus, isError, error, refetch } = useCurrentUser({ refetchOnMount: 'always' });
  // Gate on the first fresh read only. Later background refetches (focus,
  // reconnect, invalidation) must not blank the page the admin is working on.
  // A failed first read does not count: a cached admin shell must not render then.
  const status = (error as { statusCode?: number } | null)?.statusCode;
  const isRejected = isError && (status === 401 || status === 403);
  const [confirmed, setConfirmed] = useState(false);
  if (!confirmed && user && fetchStatus === 'idle' && !isError) setConfirmed(true);
  const isChecking = !user || !confirmed || isRejected;
  const isAdmin = user?.role?.toUpperCase() === UserRole.ADMIN;
  const {
    access,
    can,
    isLoading: isLoadingAccess,
    refresh: refreshAccess,
  } = useAdminAccess(isAdmin && !isChecking);

  // A role changed by a super admin shows on the next page opened, not after a reload.
  useEffect(() => refreshAccess(), [pathname, refreshAccess]);

  useEffect(() => {
    // An explicit denial: drop cached applicant details and signed document links.
    if (isRejected) purgeAdminCache(queryClient);
  }, [isRejected, queryClient]);

  useEffect(() => {
    // Sign in again when there is no account to check, or the session is
    // rejected. A transient failure on a refetch keeps the admin where they are.
    if (isError && (!user || isRejected)) {
      router.replace('/login');
      return;
    }
    if (isChecking || isAdmin) return;
    router.replace(dashboardForRole(user?.role) ?? '/customer');
  }, [user, isChecking, isAdmin, isError, isRejected, router]);

  // The first fresh read failed (e.g. 503) while a cached account exists: say
  // so and offer a retry. Admin content stays hidden until a read succeeds.
  if (isError && user && !confirmed && !isRejected) {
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

  if (isChecking || !isAdmin || isLoadingAccess) {
    return (
      <div className="bg-surface flex min-h-screen items-center justify-center">
        <Loader2 className="text-brand h-6 w-6 animate-spin" />
      </div>
    );
  }

  const needed = permissionForPath(pathname);
  const allowed = !needed || can(needed);
  const canSearch = can('users.view');

  return (
    <div className="bg-brand-tint md:bg-surface-subtle flex min-h-screen">
      <AdminSidebar can={can} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          profileHref="/admin/profile"
          searchPlaceholder={canSearch ? 'Search users by name, email or phone...' : 'Search...'}
          searchHref={canSearch ? '/admin/users' : '/admin/menu'}
          quickAction={
            can('catalogue.manage')
              ? { href: '/admin/catalogue', label: 'Edit the catalogue' }
              : { href: '/admin/menu', label: 'All admin pages' }
          }
        />
        <main className="flex-1 pb-24 md:pb-8">
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">
            {allowed ? (
              // The lists read their filters from the URL, which needs a Suspense boundary.
              <Suspense
                fallback={<div className="bg-surface-muted h-8 w-48 animate-pulse rounded-md" />}
              >
                {children}
              </Suspense>
            ) : (
              <NoticePage
                title="Not part of your admin role"
                message={
                  access?.adminRole
                    ? 'Your admin role doesn’t include this page. A super admin can change your role.'
                    : 'You don’t have an admin role yet. Ask a super admin to give you one.'
                }
                action={{ href: '/admin/menu', label: 'See what you can open' }}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
