'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  AdminRow,
  FilterPills,
  Pager,
  SearchField,
} from '@/app/components/dashboard/admin/list-controls';
import { ShoppingTabs } from '@/app/components/dashboard/admin/shopping-tabs';
import { UserFilterNotice } from '@/app/components/dashboard/admin/user-filter-notice';
import { useAdminShoppingLists } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import { SHOPPING_LIST_FILTERS, plural, shoppingListChip } from '@/lib/admin-console';
import { formatDate, formatNaira } from '@/lib/customer-adapters';

const PAGE_SIZE = 20;

export default function AdminShoppingListsPage() {
  const { q, status, user, page, setFilter, setPage } = useListParams({
    status: SHOPPING_LIST_FILTERS,
  });
  const query = useAdminShoppingLists({ q, status, userId: user, page, limit: PAGE_SIZE });
  const lists = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Shopping">
      <ShoppingTabs current="lists" user={user} />
      <FilterPills
        label="Filter by status"
        options={SHOPPING_LIST_FILTERS}
        value={status}
        onChange={(value) => setFilter('status', value)}
      />
      <SearchField
        value={q}
        placeholder="Reference, market, area or customer"
        onSearch={(term) => setFilter('q', term)}
      />
      <UserFilterNotice userId={user} onClear={() => setFilter('user', '')} />
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['shopping list', 'shopping lists'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={lists.length === 0}
        emptyMessage="No shopping lists match this."
        onRetry={() => query.refetch()}
        skeletonRows={5}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {lists.map((list) => (
            <AdminRow
              key={list.id}
              href={`/admin/shopping/lists/${list.id}`}
              title={`${list.reference} · ${formatNaira(list.estimatedGoodsBudget)}`}
              subtitle={[
                list.customer.username,
                list.shoppingLocation.name,
                plural(list._count.items, ['item', 'items']),
                plural(list._count.offers, ['offer', 'offers']),
              ].join(' · ')}
              chip={shoppingListChip(list.status)}
              note={formatDate(list.createdAt)}
            />
          ))}
        </div>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
