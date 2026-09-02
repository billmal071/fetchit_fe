'use client';

import { ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  isLoading?: boolean;
  className?: string;
}

/** One Overview tile: small caps label, large value, corner affordance. */
export function StatCard({ label, value, isLoading, className }: StatCardProps) {
  return (
    <div
      className={cn(
        'relative rounded-xl border-[0.5px] border-hairline bg-surface px-4 py-4 sm:px-5',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="font-ui truncate text-[11px] leading-normal font-medium text-subtle sm:text-xs">
          {label}
        </p>
        <ArrowUpRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-subtle" />
      </div>

      {isLoading ? (
        <div className="mt-3 h-7 w-20 animate-pulse rounded-md bg-surface-muted" />
      ) : (
        <p className="font-heading mt-2 truncate text-xl leading-tight font-bold text-strong sm:text-2xl">
          {value}
        </p>
      )}
    </div>
  );
}

interface StatGridProps {
  children: React.ReactNode;
}

export function StatGrid({ children }: StatGridProps) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</div>
  );
}
