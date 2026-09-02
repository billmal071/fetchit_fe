'use client';

import { cn } from '@/lib/utils';
import { formatNaira } from '@/lib/shopper-adapters';

interface MoneyBreakdownProps {
  rows: Array<{ label: string; value: number; emphasis?: boolean }>;
  /** Shown when the server sent no financials at all. */
  emptyMessage?: string;
  className?: string;
}

/**
 * Renders a server-calculated money breakdown.
 *
 * Deliberately dumb: it never sums, derives or reconciles anything. Per the
 * PRD the backend owns every figure, so a missing row means the API did not
 * send it — not zero.
 */
export function MoneyBreakdown({
  rows,
  emptyMessage = 'Totals will appear once the order is priced.',
  className,
}: MoneyBreakdownProps) {
  if (rows.length === 0) {
    return <p className="font-ui text-xs text-subtle">{emptyMessage}</p>;
  }

  return (
    <dl className={cn('flex w-full flex-col', className)}>
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            'flex items-center justify-between gap-4 py-2',
            row.emphasis && 'mt-1 border-t border-hairline pt-3'
          )}
        >
          <dt
            className={cn(
              'font-ui text-xs sm:text-sm',
              row.emphasis ? 'font-semibold text-strong' : 'text-body'
            )}
          >
            {row.label}
          </dt>
          <dd
            className={cn(
              'font-ui shrink-0 text-xs tabular-nums sm:text-sm',
              row.emphasis ? 'font-bold text-strong' : 'font-medium text-strong'
            )}
          >
            {formatNaira(row.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
