'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { AuditList } from '@/app/components/dashboard/admin/audit-list';
import {
  FilterPills,
  FilterSelect,
  Pager,
  SearchField,
} from '@/app/components/dashboard/admin/list-controls';
import { useAuditActions, useAuditLogs } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import { actionLabel, plural } from '@/lib/admin-console';

const PAGE_SIZE = 25;
const ACTORS = [
  { value: '', label: 'Everyone' },
  { value: 'ADMIN', label: 'Admins' },
  { value: 'USER', label: 'Customers, handymen and shoppers' },
];

export default function AdminActivityPage() {
  // `role` is who did it and `status` is what they did: the same URL keys as the other lists.
  const { q, role, status, page, setFilter, setPage } = useListParams({ role: ACTORS });
  const query = useAuditLogs({ q, actor: role, action: status, page, limit: PAGE_SIZE });
  const actions = useAuditActions();
  const entries = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Activity log">
      <FilterPills
        label="Filter by who did it"
        options={ACTORS}
        value={role}
        onChange={(value) => setFilter('role', value)}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField
          value={q}
          placeholder="Name or email of who did it"
          onSearch={(term) => setFilter('q', term)}
        />
        <FilterSelect
          label="Filter by what happened"
          options={[
            { value: '', label: 'Everything' },
            ...(actions.data ?? []).map((action) => ({
              value: action,
              label: actionLabel(action),
            })),
          ]}
          value={status}
          onChange={(value) => setFilter('status', value)}
        />
      </div>
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['entry', 'entries'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={entries.length === 0}
        emptyMessage="Nothing recorded for this."
        onRetry={() => query.refetch()}
        skeletonRows={6}
        skeletonHeight="h-[56px]"
      >
        <AuditList entries={entries} />
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
