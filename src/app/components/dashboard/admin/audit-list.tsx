import Link from 'next/link';
import { ADMIN_LINK } from './person-card';
import { actionLabel, auditHref, describeDetails, formatDateTime } from '@/lib/admin-console';
import type { AuditEntry } from '@/types/admin-console';

interface AuditListProps {
  entries: AuditEntry[];
  /** Off on the page of the thing the entries are about. */
  linkToSubject?: boolean;
}

/** Activity log entries: what happened, who did it and when. */
export function AuditList({ entries, linkToSubject = true }: AuditListProps) {
  return (
    <ul className="flex flex-col">
      {entries.map((entry) => {
        const href = linkToSubject ? auditHref(entry) : null;
        return (
          <li
            key={entry.id}
            className="border-hairline font-ui flex flex-col gap-1 border-b py-3 first:pt-0 last:border-b-0 last:pb-0 sm:flex-row sm:justify-between sm:gap-6"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-strong text-sm font-semibold">
                {actionLabel(entry.action)}
                {href && (
                  <>
                    {' '}
                    <Link href={href} className={ADMIN_LINK}>
                      Open
                    </Link>
                  </>
                )}
              </p>
              {describeDetails(entry.details).map((line) => (
                <p key={line} className="text-body text-sm break-words">
                  {line}
                </p>
              ))}
            </div>
            <p className="text-subtle shrink-0 text-xs sm:text-right">
              <Link
                href={`/admin/users/${entry.user.id}`}
                className="text-body hover:text-brand focus-visible:ring-brand rounded font-medium focus-visible:ring-2 focus-visible:outline-none"
              >
                {entry.user.username}
              </Link>
              <br className="hidden sm:block" /> {formatDateTime(entry.createdAt)}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
