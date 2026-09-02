'use client';

import { Suspense } from 'react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { RequestTabs } from '@/app/components/dashboard/handymen/request-tab';
import { ShopperOrderCard } from '@/app/components/dashboard/shopper/order-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { useShopperOrders } from '@/hooks/use-shopper';
import type { OrderFilter } from '@/types/shopper';

const FILTERS = ['active', 'completed', 'cancelled'] as const;
const PAGE_SIZE = 20;

/** The handyman tab strip takes its own union, so map onto it. */
const TAB_FOR_FILTER: Record<OrderFilter, 'new' | 'ongoing' | 'completed'> = {
  active: 'new',
  completed: 'ongoing',
  cancelled: 'completed',
};
const FILTER_FOR_TAB: Record<'new' | 'ongoing' | 'completed', OrderFilter> = {
  new: 'active',
  ongoing: 'completed',
  completed: 'cancelled',
};

function OrdersContent() {
  const [filter, setFilter] = useQueryState(
    'filter',
    parseAsStringLiteral(FILTERS).withDefault('active')
  );

  const ordersQuery = useShopperOrders({ filter, limit: PAGE_SIZE });
  const orders = ordersQuery.data?.data ?? [];

  return (
    <div className="w-full">
      <SurfaceCard title="Orders" flush>
        <div className="px-4 sm:px-5">
          <RequestTabs
            activeTab={TAB_FOR_FILTER[filter]}
            onTabChange={(tab) => setFilter(FILTER_FOR_TAB[tab])}
            labels={{ new: 'Active', ongoing: 'Completed', completed: 'Cancelled' }}
          />
        </div>

        <div className="p-4 sm:p-5">
          <QueryState
            isLoading={ordersQuery.isLoading}
            isError={ordersQuery.isError}
            error={ordersQuery.error}
            isEmpty={orders.length === 0}
            emptyMessage={
              filter === 'active'
                ? 'No active orders. Accepted offers show up here.'
                : filter === 'completed'
                  ? 'No completed orders yet.'
                  : 'No cancelled orders.'
            }
            onRetry={() => ordersQuery.refetch()}
          >
            <div className="flex flex-col gap-4">
              {orders.map((order) => (
                <ShopperOrderCard key={order.id} order={order} />
              ))}
            </div>
          </QueryState>
        </div>
      </SurfaceCard>
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" />}>
      <OrdersContent />
    </Suspense>
  );
}
