'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { AdminSidebar } from '@/app/components/dashboard/admin/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';
import { useCurrentUser } from '@/hooks/use-user';
import { dashboardForRole } from '@/lib/onboarding';
import { UserRole } from '@/types/auth';

/**
 * Admin shell — the same chrome as the other dashboards. The API enforces the
 * ADMIN role on every endpoint here; this guard only stops other roles from
 * landing on a page whose every request would 403.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  // Always re-read the account: a role changed in the database must not be
  // overruled by a `users/me` cached before the change.
  const { data: user, isFetching, isError } = useCurrentUser({ refetchOnMount: 'always' });
  const isChecking = !user || isFetching;
  const isAdmin = user?.role?.toUpperCase() === UserRole.ADMIN;

  useEffect(() => {
    // Without an account to check there is nothing to show; sign in again.
    if (isError) {
      router.replace('/login');
      return;
    }
    if (isChecking || isAdmin) return;
    router.replace(dashboardForRole(user?.role) ?? '/customer');
  }, [user, isChecking, isAdmin, isError, router]);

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
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
