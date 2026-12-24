'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { Detail, DetailGrid } from '@/app/components/dashboard/admin/list-controls';
import { ADMIN_LINK, BackLink, PersonCard } from '@/app/components/dashboard/admin/person-card';
import { useAdminOrder } from '@/hooks/use-admin-console';
import {
  accountRoleLabel,
  formatDateTime,
  humanise,
  neutralRows,
  orderLabel,
} from '@/lib/admin-console';
import { formatLocation } from '@/lib/admin-shoppers';
import { formatNaira } from '@/lib/customer-adapters';
import { itemStateLabel, itemStateTone, orderStateTone } from '@/lib/shopper-adapters';
import { describeItem, offerRows } from '@/lib/shopping-adapters';

const CANCELLED_BY: Record<string, string> = {
  CUSTOMER: 'the customer',
  SHOPPER: 'the shopper',
  SYSTEM: 'Fetchit, because the shopper didn’t confirm in time',
};

export default function AdminOrderPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const query = useAdminOrder(orderId);
  const order = query.data;

  return (
    <div className="flex w-full flex-col gap-5 sm:gap-6">
      <BackLink href="/admin/shopping">Back to orders</BackLink>

      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        skeletonRows={2}
        skeletonHeight="h-[220px]"
      >
        {order && (
          <>
            <SurfaceCard
              title={order.reference}
              action={
                <StateChip label={orderLabel(order.state)} tone={orderStateTone(order.state)} />
              }
            >
              <DetailGrid>
                <Detail label="Market">
                  {formatLocation({
                    name: order.shoppingLocation.name,
                    city: order.shoppingLocation.city ?? undefined,
                    state: order.shoppingLocation.state ?? undefined,
                  })}
                </Detail>
                <Detail label="Area">{order.handoffArea || '—'}</Detail>
                <Detail label="Shopping list">
                  <Link href={`/admin/shopping/lists/${order.request.id}`} className={ADMIN_LINK}>
                    {order.request.reference}
                  </Link>
                </Detail>
                <Detail label="Ordered">{formatDateTime(order.createdAt)}</Detail>
                <Detail label="Shopper confirmed">{formatDateTime(order.shopperAcceptedAt)}</Detail>
                <Detail label="Shopping started">{formatDateTime(order.shoppingStartedAt)}</Detail>
              </DetailGrid>
              {order.cancelledAt && (
                <p className="font-ui text-destructive text-sm">
                  Cancelled on {formatDateTime(order.cancelledAt)}
                  {order.cancelledBy &&
                    ` by ${CANCELLED_BY[order.cancelledBy] ?? humanise(order.cancelledBy)}`}
                  .{order.cancelReason && ` ${order.cancelReason}`}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <PersonCard label="Customer" person={order.customer} />
                <PersonCard
                  label="Shopper"
                  person={order.shopperProfile.user}
                  name={order.shopperProfile.displayName}
                />
              </div>
            </SurfaceCard>

            <SurfaceCard title={`Items (${order.items.length})`}>
              <ul className="flex flex-col">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="border-hairline font-ui flex items-start justify-between gap-4 border-b py-3 text-sm first:pt-0 last:border-b-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-strong font-medium break-words">{item.name}</p>
                      <p className="text-subtle text-xs">
                        {describeItem(item)} ·{' '}
                        {item.finalPurchasePrice != null
                          ? `bought at ${formatNaira(item.finalPurchasePrice)} each`
                          : `customer’s guess ${formatNaira(item.customerEstimatedPrice)} each`}
                      </p>
                    </div>
                    <StateChip
                      label={itemStateLabel(item.state)}
                      tone={itemStateTone(item.state)}
                    />
                  </li>
                ))}
              </ul>
            </SurfaceCard>

            <SurfaceCard title="Price">
              <MoneyBreakdown
                rows={order.financials ? neutralRows(offerRows(order.financials)) : []}
              />
            </SurfaceCard>

            <SurfaceCard title="History">
              {order.events.length === 0 ? (
                <p className="font-ui text-subtle text-sm">Nothing recorded yet.</p>
              ) : (
                <ol className="flex flex-col">
                  {order.events.map((event) => (
                    <li
                      key={event.id}
                      className="border-hairline font-ui flex justify-between gap-4 border-b py-3 text-sm first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <div>
                        <p className="text-strong font-medium">{humanise(event.type)}</p>
                        {event.actorRole && (
                          <p className="text-subtle text-xs">
                            {event.actorRole === 'SYSTEM'
                              ? 'Automatic'
                              : accountRoleLabel(event.actorRole)}
                          </p>
                        )}
                      </div>
                      <p className="text-subtle shrink-0 text-xs">
                        {formatDateTime(event.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </SurfaceCard>
          </>
        )}
      </QueryState>
    </div>
  );
}
