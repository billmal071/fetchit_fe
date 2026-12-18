'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  AdminRow,
  FilterSelect,
  Pager,
  SearchField,
} from '@/app/components/dashboard/admin/list-controls';
import { ShoppingTabs } from '@/app/components/dashboard/admin/shopping-tabs';
import { UserFilterNotice } from '@/app/components/dashboard/admin/user-filter-notice';
import { useAdminOrders } from '@/hooks/use-admin-console';
import { useListParams } from '@/hooks/use-list-params';
import { ORDER_FILTERS, orderLabel, plural } from '@/lib/admin-console';
import { formatDate, formatNaira } from '@/lib/customer-adapters';
import { orderStateTone } from '@/lib/shopper-adapters';

const PAGE_SIZE = 20;

export default function AdminOrdersPage() {
  const { q, status, user, page, setFilter, setPage } = useListParams({ status: ORDER_FILTERS });
  const query = useAdminOrders({ q, state: status, userId: user, page, limit: PAGE_SIZE });
  const orders = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <SurfaceCard title="Shopping">
      <ShoppingTabs current="orders" user={user} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchField
          value={q}
          placeholder="Reference, market, customer or shopper"
          onSearch={(term) => setFilter('q', term)}
        />
        <FilterSelect
          label="Filter by stage"
          options={ORDER_FILTERS}
          value={status}
          onChange={(value) => setFilter('status', value)}
        />
      </div>
      <UserFilterNotice userId={user} onClear={() => setFilter('user', '')} />
      {meta && (
        <p role="status" className="font-ui text-body -mt-1 text-sm">
          {plural(meta.total, ['order', 'orders'])}, newest first.
        </p>
      )}

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={orders.length === 0}
        emptyMessage="No orders match this."
        onRetry={() => query.refetch()}
        skeletonRows={5}
        skeletonHeight="h-[72px]"
      >
        <div className="flex flex-col gap-3">
          {orders.map((order) => (
            <AdminRow
              key={order.id}
              href={`/admin/shopping/orders/${order.id}`}
              title={`${order.reference} · ${formatNaira(order.financials?.customerTotal)}`}
              subtitle={[
                `${order.customer.username} with ${order.shopperProfile.displayName || order.shopperProfile.user.username}`,
                order.shoppingLocation.name,
                plural(order._count.items, ['item', 'items']),
              ].join(' · ')}
              chip={{ label: orderLabel(order.state), tone: orderStateTone(order.state) }}
              note={formatDate(order.createdAt)}
            />
          ))}
        </div>
      </QueryState>

      <Pager page={page} totalPages={meta?.totalPages ?? 1} onChange={setPage} />
    </SurfaceCard>
  );
}
