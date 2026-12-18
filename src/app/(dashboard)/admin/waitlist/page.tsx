'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { FilterPills, Pager, SearchField } from '@/app/components/dashboard/admin/list-controls';
import { ADMIN_LINK } from '@/app/components/dashboard/admin/person-card';
import { useAdminWaitlist } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import { WAITLIST_FILTERS, plural, waitlistAnswers } from '@/lib/admin-console';
import { formatDate } from '@/lib/customer-adapters';
import type { WaitlistEntry } from '@/types/admin-console';

const PAGE_SIZE = 20;
const ROLE_LABELS: Record<string, string> = {
  USER: 'Customer',
  HANDYMAN: 'Handyman',
  SHOPPER: 'Shopper',
};

function Entry({ entry }: { entry: WaitlistEntry }) {
  return (
    <li className="border-hairline font-ui flex flex-col gap-2 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-heading-sans text-strong text-sm font-bold break-words sm:text-base">
            {entry.fullName}
          </p>
          <p className="text-subtle text-xs break-words">
            <a href={`mailto:${entry.email}`} className={ADMIN_LINK}>
              {entry.email}
            </a>{' '}
            · {entry.city}
          </p>
        </div>
        <p className="text-subtle shrink-0 text-right text-xs">
          {ROLE_LABELS[entry.role] ?? entry.role}
          <br />
          {formatDate(entry.createdAt)}
        </p>
      </div>
      <dl className="flex flex-col gap-1 text-sm">
        {waitlistAnswers(entry).map(({ label, value }) => (
          <div key={label}>
            <dt className="text-subtle inline">{label}: </dt>
            <dd className="text-body inline break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

export default function AdminWaitlistPage() {
  const { q, role, page, setFilter, setPage } = useListParams({ role: WAITLIST_FILTERS });
  const query = useAdminWaitlist({ q, role, page, limit: PAGE_SIZE });
  const entries = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Waitlist">
      <FilterPills
        label="Filter by role"
        options={WAITLIST_FILTERS}
        value={role}
        onChange={(value) => setFilter('role', value)}
      />
      <SearchField
        value={q}
        placeholder="Name, email, city or skill"
        onSearch={(term) => setFilter('q', term)}
      />
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['person', 'people'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={entries.length === 0}
        emptyMessage={q || role ? 'Nobody matches this.' : 'Nobody has joined the waitlist yet.'}
        onRetry={() => query.refetch()}
        skeletonRows={4}
        skeletonHeight="h-[104px]"
      >
        <ul className="grid gap-3 lg:grid-cols-2">
          {entries.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ul>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
