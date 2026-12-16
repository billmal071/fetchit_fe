'use client';

import { Clock, Star } from 'lucide-react';
import { ConfirmAction } from '@/app/components/dashboard/customer/confirm-action';
import { MoneyBreakdown } from '@/app/components/dashboard/shopper/money-breakdown';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { formatNaira } from '@/lib/shopper-adapters';
import { offerRows, timeLeft } from '@/lib/shopping-adapters';
import type { CustomerShoppingOffer } from '@/types/shopping';

const CLOSED_LABELS: Partial<Record<CustomerShoppingOffer['state'], string>> = {
  ACCEPTED: 'You chose this offer',
  REJECTED: 'Not chosen',
  EXPIRED: 'Expired',
};

interface ShoppingOfferCardProps {
  offer: CustomerShoppingOffer;
  /** True while the request is open and ordering is switched on. */
  canAccept: boolean;
  isBusy?: boolean;
  onAccept: () => void;
}

/** One shopper's offer, with the full total the customer would pay. */
export function ShoppingOfferCard({ offer, canAccept, isBusy, onAccept }: ShoppingOfferCardProps) {
  const { shopper } = offer;
  const name = shopper.displayName || 'Shopper';
  const left = timeLeft(offer.expiresAt);
  const closedLabel = CLOSED_LABELS[offer.state];
  const total = formatNaira(offer.financials.customerTotal);

  return (
    <article className="border-hairline bg-surface-subtle flex flex-col gap-4 rounded-xl border p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {shopper.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- avatars come from arbitrary storage hosts
          <img
            src={shopper.avatarUrl}
            alt={`${name}’s profile photo`}
            className="h-11 w-11 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="font-heading bg-brand/10 text-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold"
          >
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading-sans text-strong truncate text-sm font-semibold sm:text-base">
              {name}
            </p>
            {closedLabel && (
              <StateChip
                label={closedLabel}
                tone={
                  offer.state === 'ACCEPTED'
                    ? 'bg-green-500/10 text-green-600 dark:text-green-400'
                    : 'bg-surface-muted text-body'
                }
              />
            )}
          </div>
          <div className="font-ui text-body mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
            {typeof shopper.rating === 'number' && (
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3" aria-hidden />
                <span className="sr-only">Rating</span>
                {shopper.rating.toFixed(1)}
              </span>
            )}
            <span>
              {shopper.completedOrders === 0
                ? 'New shopper'
                : `${shopper.completedOrders} completed ${shopper.completedOrders === 1 ? 'order' : 'orders'}`}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden />
              Can start in {offer.etaMinutes} min
            </span>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-ui text-subtle text-[11px] font-medium">Total</p>
          <p className="font-heading-sans text-strong text-sm font-semibold sm:text-base">
            {total}
          </p>
        </div>
      </div>

      {offer.note && (
        <p className="font-ui text-body text-sm leading-relaxed whitespace-pre-line">
          {offer.note}
        </p>
      )}

      <details>
        <summary className="font-ui text-brand focus-visible:ring-brand w-fit cursor-pointer rounded text-sm font-medium focus-visible:ring-2 focus-visible:outline-none">
          See how the total is made up
        </summary>
        <MoneyBreakdown rows={offerRows(offer.financials)} className="mt-2" />
      </details>

      {offer.state === 'PENDING' && canAccept && left && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-ui text-subtle text-xs">You have {left} left to choose this offer</p>
          <ConfirmAction
            trigger={
              <button
                type="button"
                disabled={isBusy}
                className="font-ui bg-brand hover:bg-brand-hover focus-visible:ring-brand h-10 rounded-full px-5 text-sm font-semibold text-white transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
              >
                Choose {name}
              </button>
            }
            title={`Choose ${name}?`}
            description={`The estimated total is ${total}. ${name} then has to confirm, and the other offers will be declined. You won’t be charged in the app now.`}
            confirmLabel="Choose shopper"
            onConfirm={onAccept}
          />
        </div>
      )}
    </article>
  );
}
