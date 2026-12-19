'use client';

import Link from 'next/link';
import { ArrowRight, CalendarDays, MapPin, Users } from 'lucide-react';
import { StateChip } from '@/app/components/dashboard/shopper/state-chip';
import { formatDate } from '@/lib/customer-adapters';
import { formatNaira } from '@/lib/shopper-adapters';
import { shoppingStatus } from '@/lib/shopping-adapters';
import type { CustomerShoppingRequest } from '@/types/shopping';

const NAMES_SHOWN = 3;

/** One of the customer's shopping lists, linking to its offers. */
export function ShoppingRequestCard({ request }: { request: CustomerShoppingRequest }) {
  const status = shoppingStatus(request.status);
  const names = request.items.slice(0, NAMES_SHOWN).map((item) => item.name);
  const more = request.itemCount - names.length;
  const offers = request.offerCount ?? 0;

  return (
    <Link
      href={`/customer/shopping-requests/${request.id}`}
      className="border-hairline bg-surface-subtle hover:border-brand/30 focus-visible:ring-brand block w-full rounded-xl border p-4 transition-colors focus-visible:ring-2 focus-visible:outline-none sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="font-heading-sans text-strong min-w-0 truncate text-sm font-semibold sm:text-base">
              {names.join(', ')}
              {more > 0 && ` + ${more} more`}
            </p>
            <StateChip label={status.label} tone={status.tone} />
          </div>
          <div className="font-ui text-body mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
            <span>{request.reference}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 shrink-0" aria-hidden />
              {request.shoppingLocation.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3 w-3 shrink-0" aria-hidden />
              {formatDate(request.createdAt)}
            </span>
            {request.status === 'OPEN' && (
              <span className="text-brand inline-flex items-center gap-1 font-medium">
                <Users className="h-3 w-3 shrink-0" aria-hidden />
                {offers} {offers === 1 ? 'offer' : 'offers'}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-6 lg:justify-end">
          <div>
            <p className="font-ui text-subtle text-[11px] font-medium">Items estimate</p>
            <p className="font-heading-sans text-strong text-sm font-semibold">
              {formatNaira(request.estimatedGoodsBudget)}
            </p>
          </div>
          <span className="font-ui text-brand inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold">
            View
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}
