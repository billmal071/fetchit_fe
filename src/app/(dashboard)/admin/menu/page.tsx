'use client';

import Link from 'next/link';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ADMIN_SECTIONS } from '@/app/components/dashboard/admin/sections';
import { useAdminAccess } from '@/hooks/use-admin-console';
import { permissionForPath } from '@/lib/admin-console';

/** Every section with a word on what it is for. The phone's bottom bar opens it as More. */
export default function AdminMenuPage() {
  const { can } = useAdminAccess();
  const sections = ADMIN_SECTIONS.filter(({ href }) => {
    const permission = permissionForPath(href);
    return !permission || can(permission);
  });

  return (
    <SurfaceCard title="All admin pages">
      {sections.length === 0 ? (
        <p className="font-ui text-body text-sm">
          There is nothing here for your admin role. A super admin can change it.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {sections.map(({ id, label, href, icon: Icon, description }) => (
            <li key={id}>
              <Link
                href={href}
                className="border-hairline hover:border-brand focus-visible:ring-brand flex h-full items-start gap-3 rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <Icon className="text-brand h-6 w-6 shrink-0" strokeWidth={1.5} aria-hidden />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="font-heading-sans text-strong text-sm font-bold">{label}</span>
                  <span className="font-ui text-body text-sm">{description}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SurfaceCard>
  );
}
