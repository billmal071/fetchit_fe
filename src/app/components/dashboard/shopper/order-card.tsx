'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, MapPin, Package } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  formatNaira,
  orderStateLabel,
  orderStateTone,
} from '@/lib/shopper-adapters';
import { StateChip } from './state-chip';
import type { ShopperOrder } from '@/types/shopper';

interface ShopperOrderCardProps {
  order: ShopperOrder;
}

function initialsOf(name: string | undefined): string {
  if (!name) return 'C';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

/** One row in the orders list, and the active-order card on the dashboard. */
export function ShopperOrderCard({ order }: ShopperOrderCardProps) {
  const href = `/shopper/orders/${order.id}`;
  const blocked = (order.pendingApprovals ?? 0) > 0;

  return (
    <div className="w-full rounded-xl border border-hairline bg-surface-subtle p-4 transition-colors hover:border-brand/30 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar className="h-11 w-11 shrink-0 border border-hairline">
            <AvatarImage src={order.customer?.avatarUrl} alt="" />
            <AvatarFallback>{initialsOf(order.customer?.name)}</AvatarFallback>
          </Avatar>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="font-heading-sans truncate text-sm font-semibold text-strong sm:text-base">
                {order.customer?.name ?? 'Customer'}
              </p>
              <StateChip label={orderStateLabel(order.state)} tone={orderStateTone(order.state)} />
            </div>

            <div className="font-ui mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-body">
              <span>{order.reference ?? order.id.slice(0, 8)}</span>
              {order.shoppingLocation?.name && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden />
                  {order.shoppingLocation.name}
                </span>
              )}
              {typeof order.itemCount === 'number' && (
                <span className="inline-flex items-center gap-1">
                  <Package className="h-3 w-3 shrink-0" aria-hidden />
                  {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                </span>
              )}
            </div>

            {blocked && (
              <p className="font-ui mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-accent-yellow-foreground">
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                {order.pendingApprovals} awaiting customer approval
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-6 lg:justify-end">
          <div>
            <p className="font-ui text-[10px] font-medium text-subtle">Your earnings</p>
            <p className="font-heading text-sm font-bold tabular-nums text-strong sm:text-base">
              {formatNaira(order.financials?.shopperNetEarnings)}
            </p>
          </div>

          <Link
            href={href}
            className="font-ui inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-hover"
          >
            Open
            <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
