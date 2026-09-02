'use client';

import { useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { ItemRow } from '@/app/components/dashboard/shopper/item-row';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  useCompleteShopping,
  useRequestPriceChange,
  useRequestSubstitution,
  useShopperOrder,
  useUpdateOrderItem,
} from '@/hooks/use-shopper';
import { isItemSettled } from '@/lib/shopper-adapters';

/** The item checklist — the screen a shopper actually works from in a market. */
export default function OrderShoppingPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const updateItem = useUpdateOrderItem();
  const requestPriceChange = useRequestPriceChange();
  const requestSubstitution = useRequestSubstitution();
  const completeShopping = useCompleteShopping();

  const isBusy =
    updateItem.isPending || requestPriceChange.isPending || requestSubstitution.isPending;

  const order = orderQuery.data;
  const items = useMemo(() => order?.items ?? [], [order?.items]);

  const progress = useMemo(() => {
    const settled = items.filter((item) => isItemSettled(item.state)).length;
    return { settled, total: items.length };
  }, [items]);

  const blocking = items.filter(
    (item) =>
      item.state === 'PRICE_CHANGE_REQUESTED' || item.state === 'SUBSTITUTION_REQUESTED'
  ).length;

  const fail = (fallback: string) => (error: { statusCode?: number; message?: string }) =>
    toast.error(
      error.statusCode === 404 ? 'This endpoint isn’t available on the API yet' : error.message || fallback
    );

  return (
    <div className="w-full">
      <button
        onClick={() => router.push(`/shopper/orders/${orderId}`)}
        className="mb-4 flex items-center text-sm font-medium text-subtle transition-colors hover:text-brand"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to order
      </button>

      <QueryState
        isLoading={orderQuery.isLoading}
        isError={orderQuery.isError}
        error={orderQuery.error}
        onRetry={() => orderQuery.refetch()}
        skeletonRows={3}
        skeletonHeight="h-32"
      >
        <div className="flex flex-col gap-5 sm:gap-6">
          <SurfaceCard
            title="Shopping checklist"
            action={
              <span className="font-ui shrink-0 text-xs font-medium text-subtle tabular-nums">
                {progress.settled}/{progress.total} settled
              </span>
            }
          >
            <OrderProgress orderId={orderId} state={order?.state} currentSegment="shopping" />

            {blocking > 0 && (
              <p className="font-ui rounded-lg bg-accent-yellow-soft px-3 py-2 text-xs font-medium text-accent-yellow-foreground">
                {blocking} {blocking === 1 ? 'item is' : 'items are'} waiting on customer
                approval. You can keep shopping the rest.
              </p>
            )}

            <p className="font-ui text-xs text-body">
              Recording a price or a substitute raises a customer approval — it does not
              change what the customer owes until they accept.
            </p>
          </SurfaceCard>

          <SurfaceCard title="Items" flush>
            <div className="flex flex-col gap-3 p-4 sm:p-5">
              {items.length === 0 && (
                <p className="font-ui text-xs text-subtle">
                  The API returned no items for this order.
                </p>
              )}

              {items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  isBusy={isBusy}
                  onMarkFound={() =>
                    updateItem.mutate(
                      { orderId, itemId: item.id, data: { state: 'FOUND' } },
                      {
                        onSuccess: () => toast.success(`${item.name} marked found`),
                        onError: fail('Could not update this item'),
                      }
                    )
                  }
                  onMarkUnavailable={() =>
                    updateItem.mutate(
                      { orderId, itemId: item.id, data: { state: 'UNAVAILABLE' } },
                      {
                        onSuccess: () =>
                          toast.info(`${item.name} marked unavailable`, {
                            description: 'Propose a substitute or let the customer decide.',
                          }),
                        onError: fail('Could not update this item'),
                      }
                    )
                  }
                  onRequestPriceChange={(actualPurchasePrice) =>
                    requestPriceChange.mutate(
                      { orderId, itemId: item.id, data: { actualPurchasePrice } },
                      {
                        onSuccess: () =>
                          toast.success('Approval requested', {
                            description: 'The customer has been asked to approve the new price.',
                          }),
                        onError: fail('Could not request a price change'),
                      }
                    )
                  }
                  onRequestSubstitution={(data) =>
                    requestSubstitution.mutate(
                      { orderId, itemId: item.id, data },
                      {
                        onSuccess: () =>
                          toast.success('Substitute proposed', {
                            description: 'The customer has been asked to approve it.',
                          }),
                        onError: fail('Could not propose a substitute'),
                      }
                    )
                  }
                />
              ))}
            </div>
          </SurfaceCard>

          <SurfaceCard title="Finish shopping">
            <p className="font-ui text-xs text-body">
              Upload your receipts before submitting the purchase summary. The backend
              decides whether the order is ready to settle.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={() => router.push(`/shopper/orders/${orderId}/receipt`)}
                variant="outline"
              >
                Upload receipt
              </Button>
              <Button
                onClick={() =>
                  completeShopping.mutate(orderId, {
                    onSuccess: () => {
                      toast.success('Shopping marked complete');
                      router.push(`/shopper/orders/${orderId}/summary`);
                    },
                    onError: fail('Could not complete shopping'),
                  })
                }
                disabled={completeShopping.isPending || blocking > 0}
                className="bg-brand hover:bg-brand-hover"
              >
                {completeShopping.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {blocking > 0 ? 'Approvals outstanding' : 'Complete shopping'}
              </Button>
            </div>
          </SurfaceCard>
        </div>
      </QueryState>
    </div>
  );
}
