'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { QueryState } from '@/app/components/dashboard/shopper/query-state';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { useShopperOffers } from '@/hooks/use-shopper';
import { formatDate } from '@/lib/customer-adapters';
import { formatNaira } from '@/lib/shopper-adapters';
import type { OfferState, ShopperOffer } from '@/types/shopper';

const PAGE_SIZE = 20;

const STATES: Record<OfferState, { label: string; tone: string }> = {
  PENDING: { label: 'Waiting for the customer', tone: 'bg-brand/10 text-brand' },
  ACCEPTED: {
    label: 'Chosen',
    tone: 'bg-green-500/10 text-green-600 dark:text-green-400',
  },
  REJECTED: { label: 'Not chosen', tone: 'bg-surface-muted text-body' },
  EXPIRED: { label: 'Expired', tone: 'bg-surface-muted text-body' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'bg-surface-muted text-body' },
};

/** Every offer this shopper has sent. Cancelled-order notifications link here. */
export default function ShopperOffersPage() {
  const [page, setPage] = useState(1);
  const query = useShopperOffers({ page, limit: PAGE_SIZE });
  const offers = query.data?.data ?? [];
  const totalPages = query.data?.meta?.totalPages ?? 1;

  return (
    <SurfaceCard
      title="My offers"
      action={
        <Link
          href="/shopper/requests"
          className="font-ui text-brand hover:text-brand-hover shrink-0 text-sm font-medium underline underline-offset-4"
        >
          Find requests
        </Link>
      }
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={offers.length === 0}
        emptyMessage="You haven’t sent an offer yet."
        onRetry={() => query.refetch()}
      >
        <div className="flex flex-col gap-4">
          {offers.map((offer) => (
            <OfferRow key={offer.id} offer={offer} />
          ))}
        </div>
      </QueryState>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-2">
          <PagerButton onClick={() => setPage(page - 1)} disabled={page <= 1}>
            Previous
          </PagerButton>
          <span className="font-ui text-subtle text-xs">
            Page {page} of {totalPages}
          </span>
          <PagerButton onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Next
          </PagerButton>
        </nav>
      )}
    </SurfaceCard>
  );
}

function OfferRow({ offer }: { offer: ShopperOffer }) {
  const state = STATES[offer.state];
  // A closed request can't be opened any more; a chosen offer lives on as an order.
  const link =
    offer.state === 'PENDING'
      ? { href: `/shopper/requests/${offer.requestId}`, label: 'View' }
      : offer.state === 'ACCEPTED'
        ? { href: '/shopper/orders', label: 'Orders' }
        : null;

  return (
    <article className="border-hairline bg-surface-subtle flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-heading-sans text-strong truncate text-sm font-semibold sm:text-base">
            {offer.request?.reference ?? 'Shopping request'}
          </p>
          <StateChip label={state.label} tone={state.tone} />
        </div>
        <p className="font-ui text-body mt-1 text-[11px]">
          {[
            offer.request?.shoppingLocation?.name,
            offer.createdAt && `Sent ${formatDate(offer.createdAt)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-6">
        <div>
          <p className="font-ui text-subtle text-[11px] font-medium">Your fee</p>
          <p className="font-heading-sans text-strong text-sm font-semibold sm:text-base">
            {formatNaira(offer.financials?.shopperFee)}
          </p>
        </div>
        {link && (
          <Link
            href={link.href}
            className="font-ui text-brand inline-flex items-center gap-1.5 text-sm font-medium"
          >
            {link.label}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        )}
      </div>
    </article>
  );
}

function PagerButton(props: React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className="font-ui border-hairline text-strong focus-visible:ring-brand rounded-full border px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
    />
  );
}
