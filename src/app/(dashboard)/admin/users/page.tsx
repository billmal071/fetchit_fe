'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  AdminRow,
  FilterPills,
  FilterSelect,
  Pager,
  SearchField,
} from '@/app/components/dashboard/admin/list-controls';
import { useAdminUsers } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import {
  ACCOUNT_ROLE_FILTERS,
  ACCOUNT_STATUS_FILTERS,
  accountChip,
  accountRoleLabel,
  adminRoleLabel,
  plural,
} from '@/lib/admin-console';
import { formatDate } from '@/lib/customer-adapters';

const PAGE_SIZE = 20;

export default function AdminUsersPage() {
  const { q, role, status, page, setFilter, setPage } = useListParams({
    role: ACCOUNT_ROLE_FILTERS,
    status: ACCOUNT_STATUS_FILTERS,
  });
  const query = useAdminUsers({ q, role, status, page, limit: PAGE_SIZE });
  const users = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Users">
      <FilterPills
        label="Filter by role"
        options={ACCOUNT_ROLE_FILTERS}
        value={role}
        onChange={(value) => setFilter('role', value)}
      />
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField
          value={q}
          placeholder="Name, email or phone"
          onSearch={(term) => setFilter('q', term)}
        />
        <FilterSelect
          label="Filter by status"
          options={ACCOUNT_STATUS_FILTERS}
          value={status}
          onChange={(value) => setFilter('status', value)}
        />
      </div>
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['account', 'accounts'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={users.length === 0}
        emptyMessage="No accounts match this."
        onRetry={() => query.refetch()}
        skeletonRows={5}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {users.map((user) => (
            <AdminRow
              key={user.id}
              href={`/admin/users/${user.id}`}
              avatar={user.avatar ?? null}
              title={user.username}
              subtitle={`${user.role === 'ADMIN' ? adminRoleLabel(user.adminRole) : accountRoleLabel(user.role)} · ${user.email}`}
              chip={accountChip(user)}
              note={`Joined ${formatDate(user.createdAt)}`}
            />
          ))}
        </div>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
