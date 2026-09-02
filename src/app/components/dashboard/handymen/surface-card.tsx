'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface SurfaceCardProps {
  /** Omit for a plain panel with no heading row. */
  title?: string;
  /** Trailing control on the heading row, e.g. a "View All" link. */
  action?: ReactNode;
  children: ReactNode;
  /** Account-style panels use a 16px radius, the denser ones 12px. */
  radius?: 'lg' | 'xl';
  /** Drops the inner padding for panels whose children own their own edges. */
  flush?: boolean;
  className?: string;
}

/**
 * The panel every handyman page is built from: white surface, soft two-tone
 * shadow, and an underlined bold heading.
 *
 * This started life as the Settings card and is now the shared primitive, so
 * the dashboard, job requests, profile and settings all read as one system
 * instead of four. `SettingsCard` delegates here.
 */
export function SurfaceCard({
  title,
  action,
  children,
  radius = 'xl',
  flush,
  className,
}: SurfaceCardProps) {
  return (
    <section
      className={cn(
        'flex w-full flex-col bg-surface',
        'shadow-[-2px_2px_6px_rgba(16,24,40,0.06),2px_-2px_8px_rgba(16,24,40,0.06)]',
        radius === 'xl' ? 'rounded-2xl' : 'rounded-xl',
        flush ? 'gap-0' : 'gap-4 p-4 sm:gap-6 sm:p-5',
        className
      )}
    >
      {title && (
        <header
          className={cn(
            'flex w-full items-center gap-4 border-b border-hairline pb-2',
            flush && 'px-4 pt-4 sm:px-5 sm:pt-5'
          )}
        >
          <h2 className="font-heading flex-1 text-base leading-[1.4] font-bold text-strong sm:text-lg">
            {title}
          </h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
