'use client';

import { useState } from 'react';
import { formatCount, formatDay } from '@/lib/admin-console';
import { cn } from '@/lib/utils';

interface ActivityBarsProps {
  title: string;
  days: ReadonlyArray<{ date: string; count: number }>;
}

/**
 * One count per day as bars, one series per chart so each keeps its own scale. Pointing at a day
 * (or tapping it) shows its number; the exact figures are also in the table under the charts.
 */
export function ActivityBars({ title, days }: ActivityBarsProps) {
  const [active, setActive] = useState<number | null>(null);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const peak = Math.max(...days.map((day) => day.count), 0);
  const shown = active === null ? null : days[active];

  return (
    <figure className="border-hairline flex min-w-0 flex-col gap-3 rounded-xl border p-4">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="font-ui text-body text-sm font-medium">{title}</span>
        <span className="font-ui text-subtle text-xs tabular-nums" aria-live="polite">
          {shown
            ? `${formatDay(shown.date)}: ${formatCount(shown.count)}`
            : `${formatCount(total)} total`}
        </span>
      </figcaption>

      <div
        role="img"
        aria-label={`${title}: ${formatCount(total)} in ${days.length} days, at most ${formatCount(peak)} in a day`}
        onPointerLeave={() => setActive(null)}
        className="border-hairline flex h-24 items-end border-b"
      >
        {days.map((day, index) => (
          <div
            key={day.date}
            onPointerEnter={() => setActive(index)}
            onPointerDown={() => setActive(index)}
            // The whole column is the target, not just the bar.
            className={cn(
              'flex h-full min-w-0 flex-1 items-end',
              days.length > 31 ? 'px-px' : 'px-[1.5px]'
            )}
          >
            <div
              className={cn(
                'mx-auto w-full max-w-6 rounded-t-[4px] transition-colors',
                active === index ? 'bg-brand-hover' : 'bg-brand'
              )}
              style={{
                height: peak ? `${(day.count / peak) * 100}%` : 0,
                minHeight: day.count ? 3 : 0,
              }}
            />
          </div>
        ))}
      </div>

      <div className="font-ui text-subtle flex justify-between text-xs">
        <span>{days[0] && formatDay(days[0].date)}</span>
        <span>{peak > 0 ? `Busiest day: ${formatCount(peak)}` : 'Nothing yet'}</span>
        <span>{days.length > 0 && formatDay(days[days.length - 1].date)}</span>
      </div>
    </figure>
  );
}
