'use client';

import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { useOrderApprovals, useShopperOrder } from '@/hooks/use-shopper';
import { formatNaira, itemStateLabel, itemStateTone } from '@/lib/shopper-adapters';

const TYPE_LABELS: Record<string, string> = {
  PRICE_CHANGE: 'Price change',
  SUBSTITUTION: 'Substitution',
  EXTRA_SERVICE: 'Extra service',
};

/**
 * Approvals blocking the order (PRD §14, §15).
 *
 * Read-only for the shopper by design: only the customer approves, and only
 * approved amounts become authoritative.
 */
export default function OrderApprovalPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const approvalsQuery = useOrderApprovals(orderId);
  const approvals = approvalsQuery.data ?? [];

  return (
    <div className="w-full">
      <button
        onClick={() => router.push(`/shopper/orders/${orderId}`)}
        className="mb-4 flex items-center text-sm font-medium text-subtle transition-colors hover:text-brand"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        Back to order
      </button>

      <div className="flex flex-col gap-5 sm:gap-6">
        <SurfaceCard title="Approvals">
          <OrderProgress
            orderId={orderId}
            state={orderQuery.data?.state}
            currentSegment="approval"
          />
          <p className="font-ui text-xs text-body">
            Waiting on the customer. You cannot approve these yourself — an amount only
            becomes authoritative once the customer accepts it.
          </p>
        </SurfaceCard>

        <SurfaceCard title="Pending decisions" flush>
          <div className="p-4 sm:p-5">
            <QueryState
              isLoading={approvalsQuery.isLoading}
              isError={approvalsQuery.isError}
              error={approvalsQuery.error}
              isEmpty={approvals.length === 0}
              emptyMessage="Nothing is waiting on the customer."
              onRetry={() => approvalsQuery.refetch()}
              skeletonRows={2}
              skeletonHeight="h-24"
            >
              <div className="flex flex-col gap-3">
                {approvals.map((approval) => (
                  <div
                    key={approval.id}
                    className="flex flex-col gap-2 rounded-xl border border-hairline bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <p className="font-heading-sans wrap-anywhere text-sm font-semibold text-strong">
                          {approval.item?.name ?? TYPE_LABELS[approval.type] ?? approval.type}
                        </p>
                        <StateChip
                          label={itemStateLabel(approval.item?.state)}
                          tone={itemStateTone(approval.item?.state)}
                        />
                      </div>
                      <p className="font-ui mt-1 text-[11px] text-body">
                        {TYPE_LABELS[approval.type] ?? approval.type}
                        {approval.requestedAt &&
                          ` · requested ${new Date(approval.requestedAt).toLocaleString('en-GB', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}`}
                      </p>
                    </div>

                    {typeof approval.financialDelta === 'number' && (
                      <div className="shrink-0 text-right">
                        <p className="font-ui text-[10px] font-medium text-subtle">
                          Change to customer total
                        </p>
                        <p className="font-heading text-sm font-bold tabular-nums text-strong">
                          {approval.financialDelta > 0 ? '+' : ''}
                          {formatNaira(approval.financialDelta)}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </QueryState>
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}
