'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { Field, FIELD } from '@/app/components/dashboard/shell/form-field';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import {
  usePreviewOffer,
  useShoppingRequest,
  useSubmitOffer,
  useWithdrawOffer,
} from '@/hooks/use-shopper';
import { breakdownRows, formatDeadline, formatNaira } from '@/lib/shopper-adapters';
import { parseOffer } from '@/lib/validations/shopping';
import { describeItem } from '@/lib/shopping-adapters';
import type { ShopperOffer, ShoppingRequest, SubmitOfferPayload } from '@/types/shopper';

/** A shopper reads the customer's list here and offers a fee to shop it. */
export default function RequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const router = useRouter();
  const requestQuery = useShoppingRequest(params?.requestId ?? '');
  const request = requestQuery.data;
  const deadline = request ? formatDeadline(request) : null;

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={() => router.back()}
        className="text-subtle hover:text-brand mb-4 flex items-center text-sm font-medium transition-colors"
      >
        <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />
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
        {request && (
          <div className="flex flex-col gap-5 sm:gap-6">
            <SurfaceCard
              title={request.reference ?? 'Shopping request'}
              action={
                deadline ? (
                  <span className="font-ui text-body shrink-0 text-xs font-medium">{deadline}</span>
                ) : undefined
              }
            >
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Fact label="Market" value={request.shoppingLocation?.name} />
                <Fact label="Delivery area" value={request.handoffArea} />
                <Fact label="Items" value={request.itemCount?.toString()} />
                <Fact label="Customer budget" value={formatNaira(request.estimatedGoodsBudget)} />
              </dl>
            </SurfaceCard>

            <SurfaceCard title="Shopping list">
              <p className="font-ui text-body text-xs">
                Prices are the customer’s estimates. Your offer is your fee for doing the shopping.
              </p>
              <ul className="flex flex-col gap-3">
                {(request.items ?? []).map((item) => (
                  <li
                    key={item.id}
                    className="border-hairline bg-surface-subtle flex items-start justify-between gap-4 rounded-xl border p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-heading-sans text-strong text-sm font-semibold break-words">
                        {item.name}
                      </p>
                      <p className="font-ui text-body mt-1 text-xs">{describeItem(item)}</p>
                      {item.notes && (
                        <p className="font-ui text-subtle mt-1 text-xs">{item.notes}</p>
                      )}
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
            </SurfaceCard>

            {request.myOffer ? (
              <MyOffer offer={request.myOffer} />
            ) : (
              <OfferForm request={request} closed={deadline === 'Closed'} />
            )}
          </div>
        )}
      </QueryState>
    </div>
  );
}

function MyOffer({ offer }: { offer: ShopperOffer }) {
  const withdrawOffer = useWithdrawOffer();

  return (
    <SurfaceCard title="Your offer">
      <p className="font-ui text-body text-sm">
        Sent. The customer is comparing offers. To change yours, withdraw it and send a new one
        while bidding is open.
      </p>
      <MoneyBreakdown rows={breakdownRows(offer.financials)} />
      <ConfirmAction
        trigger={
          <button
            type="button"
            disabled={withdrawOffer.isPending}
            className="font-ui border-hairline text-strong hover:bg-surface-subtle focus-visible:ring-brand h-10 self-end rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
          >
            {withdrawOffer.isPending ? 'Withdrawing…' : 'Withdraw offer'}
          </button>
        }
        title="Withdraw your offer?"
        description="The customer will no longer see it."
        confirmLabel="Withdraw"
        cancelLabel="Keep offer"
        destructive
        onConfirm={() =>
          withdrawOffer.mutate(offer.id, {
            onSuccess: () => toast.success('Offer withdrawn'),
            onError: (error) => toast.error(error.message || 'Could not withdraw your offer'),
          })
        }
      />
    </SurfaceCard>
  );
}

function OfferForm({ request, closed }: { request: ShoppingRequest; closed: boolean }) {
  const previewOffer = usePreviewOffer();
  const submitOffer = useSubmitOffer();
  const [fee, setFee] = useState('');
  const [eta, setEta] = useState('');
  const [note, setNote] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const range = request.earningsRange;
  const { payload, errors } = parseOffer({ fee, eta, note }, range);
  const shown = showErrors ? errors : {};

  // Totals belong to the fee they were calculated for, so any edit clears them.
  const edit = (set: (value: string) => void) => (value: string) => {
    set(value);
    previewOffer.reset();
  };

  const withValidOffer = (run: (data: SubmitOfferPayload) => void) => {
    setShowErrors(true);
    if (payload) run(payload);
  };

  if (closed) {
    return (
      <SurfaceCard title="Your offer">
        <p className="font-ui text-body text-sm">This request is closed to new offers.</p>
      </SurfaceCard>
    );
  }

  return (
    <SurfaceCard title="Your offer">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Your fee (₦)" htmlFor="fee" error={shown.fee}>
          <Input
            id="fee"
            inputMode="numeric"
            value={fee}
            onChange={(event) => edit(setFee)(event.target.value)}
            aria-invalid={Boolean(shown.fee)}
            aria-describedby={shown.fee ? 'fee-error' : undefined}
            className="h-11"
          />
          {range && (
            <p className="font-ui text-subtle text-xs">
              Between {formatNaira(range.min)} and {formatNaira(range.max)}
            </p>
          )}
        </Field>
        <Field label="Minutes until you can start" htmlFor="eta" error={shown.eta}>
          <Input
            id="eta"
            inputMode="numeric"
            placeholder="e.g. 45"
            value={eta}
            onChange={(event) => edit(setEta)(event.target.value)}
            aria-invalid={Boolean(shown.eta)}
            aria-describedby={shown.eta ? 'eta-error' : undefined}
            className="h-11"
          />
        </Field>
      </div>

      <Field label="Note to customer (optional)" htmlFor="offer-note" error={shown.note}>
        <textarea
          id="offer-note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. I’m at the market now"
          className={`${FIELD} h-auto py-2.5`}
        />
      </Field>

      {previewOffer.data && (
        <div>
          <p className="font-ui text-subtle text-xs font-medium">What the customer would pay</p>
          <MoneyBreakdown rows={breakdownRows(previewOffer.data.financials)} />
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          className="font-ui border-hairline text-strong hover:bg-surface-subtle focus-visible:ring-brand h-10 rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
          disabled={previewOffer.isPending}
          onClick={() =>
            withValidOffer((data) =>
              previewOffer.mutate(
                { requestId: request.id, data },
                {
                  onError: (error) =>
                    toast.error(error.displayMessage || 'Could not calculate the total'),
                }
              )
            )
          }
        >
          {previewOffer.isPending ? 'Calculating…' : 'See customer total'}
        </button>
        <button
          type="button"
          disabled={submitOffer.isPending}
          className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand inline-flex h-10 items-center justify-center rounded-full px-5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
          onClick={() =>
            withValidOffer((data) =>
              submitOffer.mutate(
                { requestId: request.id, data },
                {
                  onSuccess: () =>
                    toast.success('Offer sent', {
                      description: 'You’ll be notified if the customer chooses you.',
                    }),
                  onError: (error) =>
                    toast.error(error.displayMessage || 'Could not send your offer'),
                }
              )
            )
          }
        >
          {submitOffer.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          Send offer
        </button>
      </div>
    </SurfaceCard>
  );
}

function Fact({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-ui text-subtle text-[10px] font-medium">{label}</dt>
      <dd className="font-ui text-strong mt-1 truncate text-sm font-medium">{value || '—'}</dd>
    </div>
  );
}
