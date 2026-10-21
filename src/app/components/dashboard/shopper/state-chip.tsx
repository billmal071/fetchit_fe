'use client';

import { cn } from '@/lib/utils';

interface StateChipProps {
  label: string;
  /** Tailwind classes from `orderStateTone` / `itemStateTone`. */
  tone: string;
  className?: string;
}

/** Small status pill used on order cards, item rows and detail headers. */
export function StateChip({ label, tone, className }: StateChipProps) {
  return (
    <span
      className={cn(
        'font-ui inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap',
        tone,
        className
      )}
    >
      {label}
    </span>
  );
}
