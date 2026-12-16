import { Check } from 'lucide-react';
import { orderStepIndex, ORDER_STEPS } from '@/lib/shopping-adapters';
import { cn } from '@/lib/utils';
import type { OrderState } from '@/types/shopper';

/** Where a shopping order has got to, from the server's state. */
export function OrderSteps({ state }: { state: OrderState }) {
  const current = orderStepIndex(state);

  return (
    <ol aria-label="Order progress" className="grid grid-cols-1 gap-2 sm:grid-cols-5">
      {ORDER_STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'font-ui flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium',
              active
                ? 'border-brand bg-brand/10 text-brand'
                : done
                  ? 'border-hairline bg-surface-subtle text-strong'
                  : 'border-hairline text-subtle'
            )}
          >
            {done ? (
              <Check className="text-brand h-3.5 w-3.5 shrink-0" aria-label="Done" />
            ) : (
              <span aria-hidden className="w-3.5 shrink-0 text-center">
                {index + 1}
              </span>
            )}
            {label}
          </li>
        );
      })}
    </ol>
  );
}
