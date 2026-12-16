'use client';

import { Check } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ProfileHeader } from '@/app/components/dashboard/handymen/profile-header';
import { useAdminAccess } from '@/hooks/use-admin-console';
import { useCurrentUser } from '@/hooks/use-user';
import { PERMISSION_LABELS, adminRoleLabel } from '@/lib/admin-console';

export default function AdminProfilePage() {
  const { data: user } = useCurrentUser();
  const { access } = useAdminAccess();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
      <SurfaceCard title="Your account">
        <ProfileHeader
          name={user?.username}
          subtitle={user?.email}
          avatarUrl={user?.avatar || undefined}
        />
      </SurfaceCard>
      {access && (
        <SurfaceCard title={`Your admin role: ${adminRoleLabel(access.adminRole)}`}>
          {access.permissions.length === 0 ? (
            <p className="font-ui text-body text-sm">Ask a super admin to give you a role.</p>
          ) : (
            <ul className="font-ui text-body grid gap-3 text-sm sm:grid-cols-2">
              {access.permissions.map((permission) => (
                <li key={permission} className="flex items-center gap-2">
                  <Check className="text-brand h-4 w-4 shrink-0" aria-hidden />
                  {PERMISSION_LABELS[permission] ?? permission}
                </li>
              ))}
            </ul>
          )}
        </SurfaceCard>
      )}
    </div>
  );
}
