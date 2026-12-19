'use client';

import { useParams } from 'next/navigation';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { AdminRow, Detail, DetailGrid } from '@/app/components/dashboard/admin/list-controls';
import { BackLink, PersonCard } from '@/app/components/dashboard/admin/person-card';
import { useAdminShoppingList } from '@/hooks/use-admin-console';
import {
  formatDateTime,
  offerChip,
  neutralRows,
  orderLabel,
  shoppingListChip,
} from '@/lib/admin-console';
import { formatLocation } from '@/lib/admin-shoppers';
import { formatDate, formatNaira } from '@/lib/customer-adapters';
import { orderStateTone } from '@/lib/shopper-adapters';
import { describeItem, estimateRows } from '@/lib/shopping-adapters';

export default function AdminShoppingListPage() {
  const { listId } = useParams<{ listId: string }>();
  const query = useAdminShoppingList(listId);
  const list = query.data;
  const chip = list && shoppingListChip(list.status);

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <BackLink href="/admin/shopping/lists">Back to shopping lists</BackLink>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {list && chip && (
          <>
            <SurfaceCard
              title={list.reference}
              action={<StateChip label={chip.label} tone={chip.tone} />}
            >
              <DetailGrid>
                <Detail label="Market">
                  {formatLocation({
                    name: list.shoppingLocation.name,
                    city: list.shoppingLocation.city ?? undefined,
                    state: list.shoppingLocation.state ?? undefined,
                  })}
                </Detail>
                <Detail label="Posted">{formatDateTime(list.createdAt)}</Detail>
                <Detail label="Offers close">{formatDateTime(list.offerDeadline)}</Detail>
                <Detail label="Area">{list.handoffArea || '—'}</Detail>
                <Detail label="Deliver to">{list.deliveryAddress}</Detail>
                {list.cancelledAt && (
                  <Detail label="Cancelled">{formatDateTime(list.cancelledAt)}</Detail>
                )}
              </DetailGrid>
              {list.note && (
                <p className="font-ui text-body text-sm whitespace-pre-wrap">“{list.note}”</p>
              )}
              <PersonCard label="Customer" person={list.customer} />
            </SurfaceCard>

            <SurfaceCard title={`Items (${list.items.length})`}>
              <ul className="flex flex-col">
                {list.items.map((item) => (
                  <li
                    key={item.id}
                    className="border-hairline font-ui flex justify-between gap-4 border-b py-3 text-sm first:pt-0 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <p className="text-strong font-medium break-words">{item.name}</p>
                      <p className="text-subtle text-xs">{describeItem(item)}</p>
                      {item.notes && <p className="text-body text-xs">{item.notes}</p>}
                    </div>
                    <p className="text-strong shrink-0 tabular-nums">
                      {formatNaira(item.estimatedUnitPrice)} each
                    </p>
                  </li>
                ))}
              </ul>
              <MoneyBreakdown rows={neutralRows(estimateRows(list.estimate))} />
            </SurfaceCard>

            <SurfaceCard title={`Offers (${list.offers.length})`}>
              {list.offers.length === 0 ? (
                <p className="font-ui text-subtle text-sm">No shopper has made an offer.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {list.offers.map((offer) => {
                    const state = offerChip(offer.state);
                    return (
                      <li
                        key={offer.id}
                        className="border-hairline flex flex-col gap-2 rounded-xl border p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="font-heading-sans text-strong min-w-0 truncate text-sm font-bold">
                            {offer.shopperProfile.displayName || offer.shopperProfile.user.username}
                          </p>
                          <StateChip label={state.label} tone={state.tone} />
                        </div>
                        <p className="font-ui text-subtle text-xs">
                          Fee {formatNaira(offer.shopperFee)} · {offer.etaMinutes} min ·{' '}
                          {formatDateTime(offer.createdAt)}
                        </p>
                        {offer.note && <p className="font-ui text-body text-sm">{offer.note}</p>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </SurfaceCard>

            {list.orders.length > 0 && (
              <SurfaceCard title="Orders from this list">
                <div className="flex flex-col gap-3">
                  {list.orders.map((order) => (
                    <AdminRow
                      key={order.id}
                      href={`/admin/shopping/orders/${order.id}`}
                      title={order.reference}
                      subtitle={formatDate(order.createdAt)}
                      chip={{ label: orderLabel(order.state), tone: orderStateTone(order.state) }}
                    />
                  ))}
                </div>
              </SurfaceCard>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
