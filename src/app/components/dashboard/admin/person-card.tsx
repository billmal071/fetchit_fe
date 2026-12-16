'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useAdminAccess } from '@/hooks/use-admin-console';
import type { AdminPerson } from '@/types/admin-console';

const LINK =
  'text-brand hover:text-brand-hover focus-visible:ring-brand rounded font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none';

/** Who is on one side of a job or order, with how to reach them. */
export function PersonCard({
  label,
  person,
  name,
  empty,
}: {
  label: string;
  person?: AdminPerson | null;
  /** Shown instead of the username, e.g. a shopper's display name. */
  name?: string | null;
  empty?: string;
}) {
  const { can } = useAdminAccess();
  return (
    <div className="border-hairline flex min-w-0 flex-col gap-1 rounded-xl border p-4">
      <p className="font-ui text-subtle text-xs font-semibold tracking-wider uppercase">{label}</p>
      {person ? (
        <>
          <p className="font-heading-sans text-strong truncate text-sm font-bold sm:text-base">
            {can('users.view') ? (
              <Link href={`/admin/users/${person.id}`} className={LINK}>
                {name || person.username}
              </Link>
            ) : (
              name || person.username
            )}
          </p>
          <p className="font-ui text-body text-xs break-words">{person.email}</p>
          <p className="font-ui text-body text-xs">{person.phone || 'No phone number'}</p>
        </>
      ) : (
        <p className="font-ui text-subtle text-sm italic">{empty}</p>
      )}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="font-ui text-subtle hover:text-brand flex w-fit items-center text-sm font-medium transition-colors"
    >
      <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />
      {children}
    </Link>
  );
}

export { LINK as ADMIN_LINK };
