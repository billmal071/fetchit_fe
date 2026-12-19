'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { OrderSteps } from '@/app/components/dashboard/customer/order-steps';
import { ShoppingOfferCard } from '@/app/components/dashboard/customer/shopping-offer-card';
import { useFeatureEnabled } from '@/hooks/use-feature-flags';
import {
  useAcceptShoppingOffer,
  useShoppingOrderForRequest,
  useCancelShoppingOrder,
  useCancelShoppingRequest,
  useCustomerShoppingRequest,
} from '@/hooks/use-shopping';
import { isFeatureDisabledError } from '@/lib/feature-flags';
import { formatDate } from '@/lib/customer-adapters';
import { formatNaira } from '@/lib/shopper-adapters';
import {
  customerOrderLabel,
  describeItem,
  estimateRows,
  shoppingStatus,
  timeLeft,
} from '@/lib/shopping-adapters';
import type { CustomerShoppingRequestDetail } from '@/types/shopping';

const SECONDARY_BUTTON =
  'font-ui inline-flex h-10 items-center justify-center rounded-full border border-hairline px-5 text-sm font-semibold text-strong transition-colors hover:bg-surface-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-60';

export default function ShoppingRequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const query = useCustomerShoppingRequest(params?.requestId ?? '');
  const notFound = query.error?.statusCode === 404 && !isFeatureDisabledError(query.error);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 sm:gap-6">
      <Link
        href="/customer/shopping-requests"
        className="font-ui text-body hover:text-strong focus-visible:ring-brand inline-flex items-center gap-2 self-start text-sm focus-visible:ring-2 focus-visible:outline-none"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        My shopping lists
      </Link>

      {notFound ? (
        <EmptyState message="We couldn’t find this shopping list." />
      ) : (
        <QueryState
          isLoading={query.isLoading}
          // A failed background refresh shouldn't blank a page that has loaded.
          isError={query.isError && !query.data}
          error={query.error}
          onRetry={() => query.refetch()}
          skeletonRows={2}
          skeletonHeight="h-40"
        >
          {query.data && <RequestDetail request={query.data} />}
        </QueryState>
      )}
    </div>
  );
}

function RequestDetail({ request }: { request: CustomerShoppingRequestDetail }) {
  const ordersEnabled = useFeatureEnabled('shopper_orders');
  const cancelRequest = useCancelShoppingRequest(request.id);
  const acceptOffer = useAcceptShoppingOffer(request.id);

  const status = shoppingStatus(request.status);
  const isOpen = request.status === 'OPEN';
  const biddingLeft = timeLeft(request.biddingClosesAt);

  return (
    <>
      <SurfaceCard>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-strong text-lg leading-tight font-bold sm:text-xl">
              Shopping at {request.shoppingLocation.name}
            </h1>
            <p className="font-ui text-subtle mt-1 text-sm">{request.reference}</p>
          </div>
          <StateChip label={status.label} tone={status.tone} />
        </div>

        <p className="font-ui text-body text-sm">
          {isOpen &&
            (biddingLeft
              ? `Shoppers can make offers for another ${biddingLeft}.`
              : 'New offers are closed. You can still choose from any offers below.')}
          {request.status === 'EXPIRED' && 'This list has expired. You can post it again.'}
          {request.status === 'CANCELLED' && 'You cancelled this list.'}
          {request.status === 'ASSIGNED' && 'You’ve chosen a shopper for this list.'}
        </p>

        <dl className="font-ui grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <Detail label="Deliver to">
            <span className="inline-flex items-start gap-1.5">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              {request.deliveryAddress.text}
            </span>
          </Detail>
          <Detail label="Items estimate">{formatNaira(request.estimate.estimatedGoodsCost)}</Detail>
          <Detail label="Posted">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {formatDate(request.createdAt)}
            </span>
          </Detail>
        </dl>

        {request.note && (
          <p className="font-ui text-body text-sm whitespace-pre-line">
            Delivery note: {request.note}
          </p>
        )}

        <div className="border-hairline flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
          {isOpen && (
            <ConfirmAction
              trigger={
                <button
                  type="button"
                  disabled={cancelRequest.isPending}
                  className={SECONDARY_BUTTON}
                >
                  {cancelRequest.isPending ? 'Cancelling…' : 'Cancel list'}
                </button>
              }
              title="Cancel this shopping list?"
              description="Shoppers will no longer be able to make offers, and any offers you have will close. You can’t undo this."
              confirmLabel="Cancel list"
              cancelLabel="Keep list"
              destructive
              onConfirm={() =>
                cancelRequest.mutate(undefined, {
                  onSuccess: () => toast.success('Shopping list cancelled'),
                  onError: (error) => toast.error(error.message || 'Could not cancel'),
                })
              }
            />
          )}
          {!isOpen && (
            <Link
              href={`/customer/requests/new?service=shopper&from=${request.id}`}
              className={SECONDARY_BUTTON}
            >
              Shop this list again
            </Link>
          )}
        </div>
      </SurfaceCard>

      {request.status === 'ASSIGNED' && ordersEnabled && <OrderPanel requestId={request.id} />}

      {(isOpen || request.offers.length > 0) && (
        <SurfaceCard
          title="Offers"
          action={
            request.offers.length > 0 ? (
              <span className="font-ui text-subtle shrink-0 text-xs">{request.offers.length}</span>
            ) : undefined
          }
        >
          {isOpen && !ordersEnabled && (
            <p className="font-ui text-body text-sm">
              Choosing an offer isn’t available right now.
            </p>
          )}
          {request.offers.length === 0 ? (
            <div className="flex min-h-[20vh] items-center justify-center">
              <EmptyState
                message={
                  biddingLeft
                    ? 'No offers yet. They’ll show up here as shoppers respond.'
                    : 'No shoppers made an offer in time. You can post the list again.'
                }
              />
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {request.offers.map((offer) => (
                <ShoppingOfferCard
                  key={offer.id}
                  offer={offer}
                  canAccept={isOpen && ordersEnabled}
                  isBusy={acceptOffer.isPending}
                  onAccept={() =>
                    acceptOffer.mutate(offer.id, {
                      onSuccess: () =>
                        toast.success('Shopper chosen', {
                          description: 'They now need to confirm your order.',
                        }),
                      onError: (error) =>
                        toast.error(error.message || 'Could not choose this offer'),
                    })
                  }
                />
              ))}
            </div>
          )}
        </SurfaceCard>
      )}

      <SurfaceCard title="Your list">
        <ul className="flex flex-col gap-3">
          {request.items.map((item) => (
            <li
              key={item.id}
              className="border-hairline bg-surface-subtle flex items-start justify-between gap-4 rounded-xl border p-4"
            >
              <div className="min-w-0">
                <p className="font-heading-sans text-strong text-sm font-semibold break-words">
                  {item.name}
                </p>
                <p className="font-ui text-body mt-1 text-xs">{describeItem(item)}</p>
                {item.notes && <p className="font-ui text-subtle mt-1 text-xs">{item.notes}</p>}
                <p className="font-ui text-subtle mt-1 text-xs">
                  {item.substitutionPreference === 'SIMILAR_UP_TO'
                    ? `If unavailable: something similar, up to ${formatNaira(item.maxSubstitutePrice)} each`
                    : 'If unavailable: leave it out'}
                </p>
              </div>
              <p className="font-ui text-strong shrink-0 text-sm font-medium tabular-nums">
                {formatNaira(item.estimatedUnitPrice)} each
              </p>
            </li>
          ))}
        </ul>
        <MoneyBreakdown rows={estimateRows(request.estimate)} />
        {request.estimate.priceBuffer > 0 && (
          <p className="font-ui text-subtle text-xs">
            Market prices move. Allow up to {formatNaira(request.estimate.priceBuffer)} extra for
            price changes.
          </p>
        )}
      </SurfaceCard>
    </>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-hairline bg-surface-subtle min-w-0 rounded-xl border px-4 py-3">
      <dt className="text-subtle text-[11px] font-medium">{label}</dt>
      <dd className="text-strong mt-1 font-medium break-words">{children}</dd>
    </div>
  );
}

function OrderPanel({ requestId }: { requestId: string }) {
  const orderQuery = useShoppingOrderForRequest(requestId);
  const cancelOrder = useCancelShoppingOrder();
  const order = orderQuery.data;

  return (
    <SurfaceCard title="Your order">
      <QueryState
        isLoading={orderQuery.isLoading}
        isError={orderQuery.isError && !order}
        error={orderQuery.error}
        isEmpty={!order}
        emptyMessage="We couldn’t find this order."
        onRetry={() => orderQuery.refetch()}
        skeletonRows={1}
      >
        {order && <OrderSteps state={order.state} />}
        {order && (
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-heading-sans text-strong text-base font-semibold">
                {customerOrderLabel(order.state)}
              </p>
              <p className="font-ui text-body mt-1 text-sm">
                {order.shopper.displayName || 'Your shopper'} · {order.reference} ·{' '}
                {formatNaira(order.financials.customerTotal)}
              </p>
              {order.state === 'ASSIGNED' && (
                <p className="font-ui text-subtle mt-1 text-xs">
                  If they don’t confirm in time, your list reopens so other shoppers can make
                  offers.
                </p>
              )}
            </div>
            {order.state === 'ASSIGNED' && (
              <ConfirmAction
                trigger={
                  <button
                    type="button"
                    disabled={cancelOrder.isPending}
                    className={SECONDARY_BUTTON}
                  >
                    {cancelOrder.isPending ? 'Cancelling…' : 'Cancel order'}
                  </button>
                }
                title="Cancel this order?"
                description="Your list reopens for new offers. The offers you already had stay closed, and this shopper can’t make another one."
                confirmLabel="Cancel order"
                cancelLabel="Keep order"
                destructive
                onConfirm={() =>
                  cancelOrder.mutate(order.id, {
                    onSuccess: () => toast.success('Order cancelled. Your list is open again.'),
                    onError: (error) => toast.error(error.message || 'Could not cancel'),
                  })
                }
              />
            )}
          </div>
        )}
      </QueryState>
    </SurfaceCard>
  );
}
