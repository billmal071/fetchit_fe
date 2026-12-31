'use client';

import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import {
  useAcceptOrder,
  useOrderEvents,
  useShopperOrder,
  useStartShopping,
} from '@/hooks/use-shopper';
import {
  breakdownRows,
  earningsRows,
  formatNaira,
  orderStateLabel,
  orderStateTone,
} from '@/lib/shopper-adapters';

export default function OrderDetailPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const eventsQuery = useOrderEvents(orderId);
  const acceptOrder = useAcceptOrder();
  const startShopping = useStartShopping();

  const order = orderQuery.data;

  const handleAccept = () =>
    acceptOrder.mutate(orderId, {
      onSuccess: () => toast.success('Order accepted'),
      onError: (error) => toast.error(error.message || 'Could not accept this order'),
    });

  const handleStart = () =>
    startShopping.mutate(orderId, {
      onSuccess: () => {
        toast.success('Shopping started');
        router.push(`/shopper/orders/${orderId}/shopping`);
      },
      onError: (error) => toast.error(error.message || 'Could not start shopping'),
    });

  return (
    <div className="w-full">
      <button
        onClick={() => router.back()}
        className="mb-4 flex items-center text-sm font-medium text-subtle transition-colors hover:text-brand"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back
      </button>

      <QueryState
        isLoading={orderQuery.isLoading}
        isError={orderQuery.isError}
        error={orderQuery.error}
        onRetry={() => orderQuery.refetch()}
        skeletonRows={2}
        skeletonHeight="h-40"
      >
        <div className="flex flex-col gap-5 sm:gap-6">
          <SurfaceCard
            title={order?.reference ?? 'Order'}
            action={
              <StateChip
                label={orderStateLabel(order?.state)}
                tone={orderStateTone(order?.state)}
              />
            }
          >
            <OrderProgress orderId={orderId} state={order?.state} />

            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="Customer" value={order?.customer?.name} />
              <Fact label="Market" value={order?.shoppingLocation?.name} />
              <Fact label="Handoff area" value={order?.handoffArea} />
              <Fact label="Items" value={order?.itemCount?.toString()} />
            </dl>

            <div className="flex flex-wrap items-center gap-3">
              {order?.state === 'ASSIGNED' && (
                <Button
                  onClick={handleAccept}
                  disabled={acceptOrder.isPending}
                  className="bg-brand hover:bg-brand-hover"
                >
                  {acceptOrder.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Accept job
                </Button>
              )}

              {order?.state === 'SHOPPER_ACCEPTED' && (
                <Button
                  onClick={handleStart}
                  disabled={startShopping.isPending}
                  className="bg-brand hover:bg-brand-hover"
                >
                  {startShopping.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Start shopping
                </Button>
              )}

              {order && order.state !== 'ASSIGNED' && (
                <Link
                  href={`/shopper/orders/${orderId}/shopping`}
                  className="font-ui inline-flex items-center rounded-full bg-surface-muted px-5 py-2.5 text-sm font-semibold text-strong transition-colors hover:bg-surface-subtle"
                >
                  Open checklist
                </Link>
              )}

              {order?.conversationId && (
                <Link
                  href={`/shopper/messages/${order.conversationId}`}
                  className="font-ui inline-flex items-center gap-2 rounded-full bg-surface-muted px-5 py-2.5 text-sm font-semibold text-strong transition-colors hover:bg-surface-subtle"
                >
                  <MessageCircle className="h-4 w-4" />
                  Message customer
                </Link>
              )}
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 sm:gap-6">
            <SurfaceCard title="Customer total">
              <MoneyBreakdown rows={breakdownRows(order?.financials)} />
            </SurfaceCard>

            <SurfaceCard title="Your earnings">
              <MoneyBreakdown
                rows={earningsRows(order?.financials)}
                emptyMessage="Earnings are calculated once the purchase summary is settled."
              />
            </SurfaceCard>
          </div>

          {order?.extraServices && order.extraServices.length > 0 && (
            <SurfaceCard title="Extra services">
              <div className="flex flex-col gap-2">
                {order.extraServices.map((service) => (
                  <div
                    key={service.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-hairline bg-surface-subtle p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-ui wrap-anywhere text-sm text-strong">{service.name}</p>
                      <p className="font-ui text-[11px] text-subtle">
                        {service.completed ? 'Completed' : 'Pending'}
                      </p>
                    </div>
                    <span className="font-ui shrink-0 text-sm font-medium text-strong">
                      {formatNaira(service.fee)}
                    </span>
                  </div>
                ))}
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard title="Activity">
            <p className="font-ui text-xs text-body">
              Structured audit events, not chat. Every financial and state change is
              recorded here by the backend.
            </p>
            <QueryState
              isLoading={eventsQuery.isLoading}
              isError={eventsQuery.isError}
              error={eventsQuery.error}
              isEmpty={(eventsQuery.data ?? []).length === 0}
              emptyMessage="No events recorded yet."
              onRetry={() => eventsQuery.refetch()}
              skeletonRows={3}
              skeletonHeight="h-12"
            >
              <ol className="flex flex-col gap-2">
                {(eventsQuery.data ?? []).map((event) => (
                  <li
                    key={event.id}
                    className="flex items-center justify-between gap-4 rounded-lg border border-hairline bg-surface-subtle px-3 py-2"
                  >
                    <span className="font-ui truncate text-xs font-medium text-strong">
                      {event.type.replaceAll('_', ' ').toLowerCase()}
                    </span>
                    <span className="font-ui shrink-0 text-[11px] text-subtle">
                      {event.createdAt
                        ? new Date(event.createdAt).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </li>
                ))}
              </ol>
            </QueryState>
          </SurfaceCard>
        </div>
      </QueryState>
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-ui text-[10px] font-medium text-subtle">{label}</dt>
      <dd className="font-ui mt-1 wrap-anywhere text-sm font-medium text-strong">{value || '—'}</dd>
    </div>
  );
}
