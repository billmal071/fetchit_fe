'use client';

import { Suspense, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AdminSidebar } from '@/app/components/dashboard/admin/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';
import { NoticePage } from '@/app/components/dashboard/shell/notice-page';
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
  // Always re-read the account: a role changed in the database must not be
  // overruled by a `users/me` cached before the change.
  const { data: user, isFetching, isError } = useCurrentUser({ refetchOnMount: 'always' });
  const isChecking = !user || isFetching;
  const isAdmin = user?.role?.toUpperCase() === UserRole.ADMIN;
  const { access, can, isLoading: isLoadingAccess } = useAdminAccess(isAdmin);

  useEffect(() => {
    // Without an account to check there is nothing to show; sign in again.
    if (isError) {
      router.replace('/login');
      return;
    }
    if (isChecking || isAdmin) return;
    router.replace(dashboardForRole(user?.role) ?? '/customer');
  }, [user, isChecking, isAdmin, isError, router]);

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
