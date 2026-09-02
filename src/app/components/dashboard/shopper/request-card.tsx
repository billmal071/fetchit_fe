'use client';

import Link from 'next/link';
import { ArrowRight, Clock, MapPin, Package } from 'lucide-react';
import { formatDeadline, formatNaira } from '@/lib/shopper-adapters';
import type { ShoppingRequest } from '@/types/shopper';

interface ShopperRequestCardProps {
  request: ShoppingRequest;
}

/**
 * One row in the request marketplace (PRD §7).
 *
 * Everything shown here is server-supplied — including `earningsEstimate`,
 * which the backend calculates for this specific shopper.
 */
export function ShopperRequestCard({ request }: ShopperRequestCardProps) {
  const deadline = formatDeadline(request);
  const href = `/shopper/requests/${request.id}`;

  return (
    <div className="w-full rounded-xl border border-hairline bg-surface-subtle p-4 transition-colors hover:border-brand/30 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-heading-sans truncate text-sm font-semibold text-strong sm:text-base">
              {request.reference ?? `Request ${request.id.slice(0, 8)}`}
            </p>
            {deadline && (
              <span className="font-ui inline-flex items-center gap-1 text-[11px] font-medium text-accent-yellow-foreground">
                <Clock className="h-3 w-3" aria-hidden />
                {deadline}
              </span>
            )}
          </div>

          <div className="font-ui mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-body">
            {request.shoppingLocation?.name && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                {request.shoppingLocation.name}
              </span>
            )}
            {typeof request.itemCount === 'number' && (
              <span className="inline-flex items-center gap-1">
                <Package className="h-3 w-3 shrink-0" aria-hidden />
                {request.itemCount} {request.itemCount === 1 ? 'item' : 'items'}
              </span>
            )}
            {request.handoffArea && <span>Handoff: {request.handoffArea}</span>}
          </div>

          {request.requestedServices && request.requestedServices.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {request.requestedServices.map((service) => (
                <span
                  key={service.id}
                  className="font-ui rounded-full border border-brand/20 bg-brand/10 px-2.5 py-1 text-[10px] font-medium text-brand"
                >
                  {service.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-6 lg:justify-end">
          <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
            <Figure label="Goods budget" value={request.estimatedGoodsBudget} />
            <Figure label="You could earn" value={request.earningsEstimate} accent />
          </div>

          <Link
            href={href}
            className="font-ui inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            {request.hasSubmittedOffer ? 'View offer' : 'View & bid'}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Figure({
  label,
  value,
  accent,
}: {
  label: string;
  value?: number;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0">
      <p className="font-ui text-[10px] font-medium text-subtle">{label}</p>
      <p
        className={`font-heading text-sm font-bold tabular-nums sm:text-base ${
          accent ? 'text-brand' : 'text-strong'
        }`}
      >
        {formatNaira(value)}
      </p>
    </div>
  );
}
