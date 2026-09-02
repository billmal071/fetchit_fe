'use client';

import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { OrderState } from '@/types/shopper';

/** The order lifecycle as the shopper walks it (PRD §11). */
const STEPS = [
  { key: 'shopping', label: 'Shopping', segment: 'shopping' },
  { key: 'approval', label: 'Approvals', segment: 'approval' },
  { key: 'receipt', label: 'Receipt', segment: 'receipt' },
  { key: 'summary', label: 'Summary', segment: 'summary' },
  { key: 'handoff', label: 'Handoff', segment: 'handoff' },
] as const;

/** How far the backend state says we've got. */
const REACHED: Record<OrderState, number> = {
  ASSIGNED: 0,
  SHOPPER_ACCEPTED: 0,
  SHOPPING_STARTED: 0,
  AWAITING_APPROVAL: 1,
  PREPARATION: 1,
  RECEIPT_PENDING: 2,
  SHOPPING_COMPLETED: 3,
  READY_FOR_HANDOFF: 4,
  IN_TRANSIT: 4,
  COMPLETED: 5,
  CANCELLED: 0,
};

interface OrderProgressProps {
  orderId: string;
  state: OrderState | undefined;
  /** Highlights the step the shopper is currently viewing. */
  currentSegment?: string;
}

/**
 * Step rail across the order flow. Progress is derived from the backend order
 * state, never from local navigation, so a refresh can't fake completion.
 */
export function OrderProgress({ orderId, state, currentSegment }: OrderProgressProps) {
  const reached = state ? REACHED[state] : 0;

  return (
    <nav aria-label="Order progress" className="w-full overflow-x-auto">
      <ol className="flex min-w-max items-center gap-1">
        {STEPS.map((step, index) => {
          const done = index < reached;
          const active = currentSegment === step.segment;

          return (
            <li key={step.key} className="flex items-center gap-1">
              <Link
                href={`/shopper/orders/${orderId}/${step.segment}`}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'font-ui inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                  active
                    ? 'bg-brand text-white'
                    : done
                      ? 'bg-green-500/10 text-green-600 hover:bg-green-500/20 dark:text-green-400'
                      : 'bg-surface-muted text-body hover:bg-surface-subtle'
                )}
              >
                {done && <Check className="h-3 w-3 shrink-0" aria-hidden />}
                {step.label}
              </Link>
              {index < STEPS.length - 1 && (
                <ChevronRight className="h-3 w-3 shrink-0 text-subtle" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
