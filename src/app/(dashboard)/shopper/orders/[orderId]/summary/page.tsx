'use client';

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { useMarkReadyForHandoff, useShopperOrder } from '@/hooks/use-shopper';
import {
  breakdownRows,
  earningsRows,
  formatNaira,
  itemStateLabel,
  itemStateTone,
} from '@/lib/shopper-adapters';

/** Purchase summary before settlement (PRD §18). */
export default function OrderSummaryPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const markReady = useMarkReadyForHandoff();

  const order = orderQuery.data;
  const items = order?.items ?? [];
  const financials = order?.financials;

  const estimated = financials?.estimatedGoodsCost;
  const actual = financials?.actualGoodsCost;
  const variance =
    typeof estimated === 'number' && typeof actual === 'number' ? actual - estimated : null;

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
        skeletonRows={2}
        skeletonHeight="h-40"
      >
        <div className="flex flex-col gap-5 sm:gap-6">
          <SurfaceCard title="Purchase summary">
            <OrderProgress orderId={orderId} state={order?.state} currentSegment="summary" />

            {variance !== null && (
              <div className="rounded-xl border border-hairline bg-surface-subtle p-4">
                <p className="font-ui text-[11px] font-medium text-subtle">
                  Estimated vs actual goods cost
                </p>
                <p className="font-heading mt-1 text-sm font-bold text-strong">
                  {formatNaira(estimated)} → {formatNaira(actual)}{' '}
                  <span className={variance > 0 ? 'text-destructive' : 'text-green-600'}>
                    ({variance > 0 ? '+' : ''}
                    {formatNaira(variance)})
                  </span>
                </p>
                <p className="font-ui mt-1 text-[11px] text-subtle">
                  Unused customer funds are reconciled by the platform, not here.
                </p>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard title="Purchased items" flush>
            <div className="flex flex-col gap-2 p-4 sm:p-5">
              {items.length === 0 && (
                <p className="font-ui text-xs text-subtle">No items returned for this order.</p>
              )}
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-hairline bg-surface-subtle p-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="font-ui break-words text-sm font-medium text-strong">
                        {item.substitution?.name ?? item.name}
                      </p>
                      <StateChip
                        label={itemStateLabel(item.state)}
                        tone={itemStateTone(item.state)}
                      />
                    </div>
                    <p className="font-ui text-[11px] text-subtle">
                      {item.substitution ? `substituted for ${item.name} · ` : ''}
                      {item.quantity}
                      {item.unit ? ` ${item.unit}` : ''}
                    </p>
                  </div>
                  <span className="font-ui shrink-0 text-sm font-medium tabular-nums text-strong">
                    {formatNaira(item.finalPurchasePrice ?? item.approvedPrice)}
                  </span>
                </div>
              ))}
            </div>
          </SurfaceCard>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 sm:gap-6">
            <SurfaceCard title="Customer total">
              <MoneyBreakdown rows={breakdownRows(financials)} />
              <p className="font-ui text-[11px] text-subtle">
                Service, delivery, platform and tax components are shown separately, as
                required. All figures are calculated by the backend.
              </p>
            </SurfaceCard>

            <SurfaceCard title="Your earnings">
              <MoneyBreakdown
                rows={earningsRows(financials)}
                emptyMessage="Earnings are calculated at settlement."
              />
            </SurfaceCard>
          </div>

          <SurfaceCard title="Ready for handoff">
            <p className="font-ui text-xs text-body">
              Marking this ready moves the order to handoff. Completion — and the release
              of your earnings — is decided by the backend.
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                onClick={() =>
                  markReady.mutate(orderId, {
                    onSuccess: () => {
                      toast.success('Marked ready for handoff');
                      router.push(`/shopper/orders/${orderId}/handoff`);
                    },
                    onError: (error) =>
                      toast.error(
                        error.statusCode === 404
                          ? 'This endpoint isn’t available on the API yet'
                          : error.message || 'Could not mark ready'
                      ),
                  })
                }
                disabled={markReady.isPending}
                className="bg-brand hover:bg-brand-hover"
              >
                {markReady.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Mark ready for handoff
              </Button>
            </div>
          </SurfaceCard>
        </div>
      </QueryState>
    </div>
  );
}
