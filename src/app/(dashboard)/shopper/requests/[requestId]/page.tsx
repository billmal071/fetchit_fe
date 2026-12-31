'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  usePreviewOffer,
  useShoppingRequest,
  useSubmitOffer,
} from '@/hooks/use-shopper';
import {
  breakdownRows,
  earningsRows,
  formatDeadline,
  formatNaira,
} from '@/lib/shopper-adapters';
import type { SubmitOfferPayload } from '@/types/shopper';

/**
 * Request detail and bidding (PRD §8).
 *
 * The shopper prices individual lines only. Totals come back from
 * `POST /shopper/requests/:id/offers/preview` — the frontend never adds up its
 * own authoritative figures.
 */
export default function RequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const requestId = params?.requestId ?? '';
  const router = useRouter();

  const requestQuery = useShoppingRequest(requestId);
  const previewOffer = usePreviewOffer();
  const submitOffer = useSubmitOffer();

  /** itemId -> shopper's proposed price, as typed. */
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [selectedServices, setSelectedServices] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');

  const request = requestQuery.data;
  const items = useMemo(() => request?.items ?? [], [request?.items]);
  const deadline = request ? formatDeadline(request) : null;
  const closed = deadline === 'Closed';

  const payload: SubmitOfferPayload = useMemo(
    () => ({
      items: items
        .map((item) => ({
          requestItemId: item.id,
          proposedPrice: Number(prices[item.id]),
        }))
        .filter((line) => Number.isFinite(line.proposedPrice) && line.proposedPrice > 0),
      services: Array.from(selectedServices).map((serviceId) => ({ serviceId })),
      note: note.trim() || undefined,
    }),
    [items, prices, selectedServices, note]
  );

  const allPriced = items.length > 0 && payload.items.length === items.length;
  const preview = previewOffer.data;

  const handlePreview = () => {
    if (!allPriced) {
      toast.error('Give every item a price first');
      return;
    }
    previewOffer.mutate(
      { requestId, data: payload },
      {
        onError: (error) =>
          toast.error(
            error.statusCode === 404
              ? 'The offer-preview endpoint isn’t available yet'
              : error.message || 'Could not calculate totals'
          ),
      }
    );
  };

  const handleSubmit = () => {
    if (!allPriced) {
      toast.error('Give every item a price first');
      return;
    }
    submitOffer.mutate(
      { requestId, data: payload },
      {
        onSuccess: () => {
          toast.success('Offer submitted', {
            description: 'You’ll be notified if the customer accepts.',
          });
          router.push('/shopper/requests');
        },
        onError: (error) =>
          toast.error(
            error.statusCode === 404
              ? 'The submit-offer endpoint isn’t available yet'
              : error.message || 'Could not submit your offer'
          ),
      }
    );
  };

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
        isLoading={requestQuery.isLoading}
        isError={requestQuery.isError}
        error={requestQuery.error}
        onRetry={() => requestQuery.refetch()}
        skeletonRows={2}
        skeletonHeight="h-40"
      >
        <div className="flex flex-col gap-5 sm:gap-6">
          <SurfaceCard
            title={request?.reference ?? 'Shopping Request'}
            action={
              deadline ? (
                <span className="font-ui shrink-0 text-xs font-medium text-accent-yellow-foreground">
                  {deadline}
                </span>
              ) : undefined
            }
          >
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Fact label="Market" value={request?.shoppingLocation?.name} />
              <Fact label="Handoff area" value={request?.handoffArea} />
              <Fact label="Items" value={request?.itemCount?.toString()} />
              <Fact
                label="Customer budget"
                value={formatNaira(request?.estimatedGoodsBudget)}
              />
            </dl>
          </SurfaceCard>

          <SurfaceCard title="Shopping list">
            <p className="font-ui text-xs text-body">
              Price each line. The customer&apos;s estimate is shown for reference — your
              price is what the offer is built from.
            </p>

            <div className="flex flex-col gap-3">
              {items.length === 0 && (
                <p className="font-ui text-xs text-subtle">
                  The API returned no items for this request.
                </p>
              )}

              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface-subtle p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-heading-sans wrap-anywhere text-sm font-semibold text-strong">
                      {item.name}
                    </p>
                    <p className="font-ui mt-1 text-[11px] text-body">
                      {item.quantity}
                      {item.unit ? ` ${item.unit}` : ''}
                      {typeof item.customerEstimatedPrice === 'number' &&
                        ` · customer estimate ${formatNaira(item.customerEstimatedPrice)}`}
                    </p>
                    {item.notes && (
                      <p className="font-ui mt-1 text-[11px] text-subtle italic">{item.notes}</p>
                    )}
                  </div>

                  <label className="flex shrink-0 items-center gap-2">
                    <span className="font-ui text-[11px] font-medium text-subtle">
                      Your price
                    </span>
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={prices[item.id] ?? ''}
                      onChange={(event) =>
                        setPrices((prev) => ({ ...prev, [item.id]: event.target.value }))
                      }
                      className="h-10 w-28"
                      placeholder="0"
                    />
                  </label>
                </div>
              ))}
            </div>
          </SurfaceCard>

          {request?.requestedServices && request.requestedServices.length > 0 && (
            <SurfaceCard title="Requested extra services">
              <p className="font-ui text-xs text-body">
                These are billed separately and must never be folded into an item price.
              </p>
              <div className="flex flex-col gap-2">
                {request.requestedServices.map((service) => {
                  const checked = selectedServices.has(service.id);
                  return (
                    <label
                      key={service.id}
                      className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-hairline bg-surface-subtle p-3"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedServices((prev) => {
                              const next = new Set(prev);
                              if (next.has(service.id)) next.delete(service.id);
                              else next.add(service.id);
                              return next;
                            })
                          }
                          className="h-4 w-4 accent-[var(--color-brand)]"
                        />
                        <span className="min-w-0">
                          <span className="font-ui block wrap-anywhere text-sm text-strong">
                            {service.name}
                          </span>
                          {service.description && (
                            <span className="font-ui block wrap-anywhere text-[11px] text-subtle">
                              {service.description}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="font-ui shrink-0 text-sm font-medium text-strong">
                        {formatNaira(service.fee)}
                      </span>
                    </label>
                  );
                })}
              </div>
            </SurfaceCard>
          )}

          <SurfaceCard
            title="Your offer"
            action={
              <button
                type="button"
                onClick={handlePreview}
                disabled={previewOffer.isPending || !allPriced}
                className="font-ui inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-brand underline underline-offset-4 disabled:opacity-50"
              >
                {previewOffer.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Recalculate
              </button>
            }
          >
            <p className="font-ui text-xs text-body">
              Platform fee and VAT are set by Fetchit and shown here once calculated. You
              cannot edit the customer total directly.
            </p>

            <MoneyBreakdown
              rows={breakdownRows(preview?.financials)}
              emptyMessage="Price the items, then recalculate to see the customer total."
            />

            {earningsRows(preview?.financials).length > 0 && (
              <div className="rounded-xl border border-hairline bg-surface-subtle p-4">
                <p className="font-ui mb-1 text-[11px] font-medium text-subtle">
                  Your earnings
                </p>
                <MoneyBreakdown rows={earningsRows(preview?.financials)} />
              </div>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="font-ui text-[11px] font-medium text-subtle">
                Note to customer (optional)
              </span>
              <textarea
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Anything the customer should know about your offer."
                className="w-full rounded-lg border border-hairline bg-surface p-3 text-sm focus:ring-2 focus:ring-brand focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-3">
              <Button
                onClick={handleSubmit}
                disabled={submitOffer.isPending || !allPriced || closed}
                className="bg-brand hover:bg-brand-hover"
              >
                {submitOffer.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {closed ? 'Offer window closed' : 'Submit offer'}
              </Button>
            </div>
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
      <dd className="font-ui mt-1 wrap-anywhere text-sm font-medium text-strong">
        {value || '—'}
      </dd>
    </div>
  );
}
