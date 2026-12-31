'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { OrderProgress } from '@/app/components/dashboard/shopper/order-progress';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { useConfirmHandoff, useShopperOrder } from '@/hooks/use-shopper';
import { earningsRows, orderStateLabel, orderStateTone } from '@/lib/shopper-adapters';

/** Handoff and completion (PRD §19). */
export default function OrderHandoffPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId ?? '';
  const router = useRouter();

  const orderQuery = useShopperOrder(orderId);
  const confirmHandoff = useConfirmHandoff();

  const [code, setCode] = useState('');
  const [note, setNote] = useState('');

  const order = orderQuery.data;
  const completed = order?.state === 'COMPLETED';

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
          <SurfaceCard
            title="Handoff"
            action={
              <StateChip
                label={orderStateLabel(order?.state)}
                tone={orderStateTone(order?.state)}
              />
            }
          >
            <OrderProgress orderId={orderId} state={order?.state} currentSegment="handoff" />
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Fact label="Customer" value={order?.customer?.name} />
              <Fact label="Handoff area" value={order?.handoffArea} />
              <Fact
                label="Scheduled"
                value={
                  order?.handoffAt
                    ? new Date(order.handoffAt).toLocaleString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : undefined
                }
              />
            </dl>
          </SurfaceCard>

          {!completed ? (
            <SurfaceCard title="Confirm handoff">
              <p className="font-ui text-xs text-body">
                Enter the confirmation the customer gives you. The order only completes when
                the backend&apos;s conditions are satisfied — confirming here does not
                complete it on its own.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="flex flex-1 flex-col gap-1.5">
                  <span className="font-ui text-[11px] font-medium text-subtle">
                    Confirmation code
                  </span>
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    className="h-10"
                    placeholder="Code from the customer"
                  />
                </label>
                <label className="flex flex-1 flex-col gap-1.5">
                  <span className="font-ui text-[11px] font-medium text-subtle">
                    Note (optional)
                  </span>
                  <Input
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    className="h-10"
                    placeholder="Anything worth recording"
                  />
                </label>
                <Button
                  onClick={() =>
                    confirmHandoff.mutate(
                      {
                        orderId,
                        data: { code: code.trim() || undefined, note: note.trim() || undefined },
                      },
                      {
                        onSuccess: () => toast.success('Handoff confirmed'),
                        onError: (error) =>
                          toast.error(
                            error.statusCode === 404
                              ? 'This endpoint isn’t available on the API yet'
                              : error.message || 'Could not confirm handoff'
                          ),
                      }
                    )
                  }
                  disabled={confirmHandoff.isPending}
                  className="bg-brand hover:bg-brand-hover"
                >
                  {confirmHandoff.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirm handoff
                </Button>
              </div>
            </SurfaceCard>
          ) : (
            <SurfaceCard title="Completed">
              <p className="font-ui text-xs text-body">
                This order is complete. Eligible earnings move from pending to available
                according to the platform&apos;s settlement rules.
              </p>
              <MoneyBreakdown
                rows={earningsRows(order?.financials)}
                emptyMessage="Earnings will appear once settlement runs."
              />
            </SurfaceCard>
          )}
        </div>
      </QueryState>
    </div>
  );
}

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-ui text-[10px] font-medium text-subtle">{label}</dt>
      <dd className="font-ui mt-1 break-words text-sm font-medium text-strong">{value || '—'}</dd>
    </div>
  );
}
