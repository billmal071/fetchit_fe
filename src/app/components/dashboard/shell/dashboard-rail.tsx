'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useFlagValues } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';
import type { FeatureFlagKey } from '@/types/feature-flags';

export interface RailItem {
  id: string;
  label: string;
  href: string;
  /** Receives `active` so a glyph can fill when selected. */
  icon: (active: boolean) => ReactNode;
  /** Keeps the item on the desktop rail but out of the crowded mobile bar. */
  hideOnMobile?: boolean;
  /** Hidden while this feature flag is explicitly off (shown while flags load or fail). */
  flag?: FeatureFlagKey;
  /** Page not built yet: rendered as a disabled, non-link entry instead of a 404. */
  comingSoon?: boolean;
}

interface DashboardRailProps {
  items: RailItem[];
  /** Pinned to the bottom of the rail, e.g. Settings. */
  bottomItems?: RailItem[];
  /** Fallback when no item's href matches the current path. */
  fallbackId: string;
}

/**
 * The navigation rail shared by every dashboard route: a fixed left rail from
 * `md`, a bottom bar below it.
 *
 * Extracted from the handyman sidebar so the shopper section renders the
 * identical chrome from one definition instead of a copy that drifts.
 */
export function DashboardRail({
  items: allItems,
  bottomItems: allBottomItems = [],
  fallbackId,
}: DashboardRailProps) {
  const pathname = usePathname() ?? '';
  // Only a flag the server says is off hides an entry; unknown (loading/error) keeps it.
  const flags = useFlagValues();
  const visible = (item: RailItem) => !item.flag || flags?.[item.flag] !== false;
  const items = allItems.filter(visible);
  const bottomItems = allBottomItems.filter(visible);

  const all = [...items, ...bottomItems];
  // Longest matching href wins, so /shopper/orders beats /shopper.
  const active =
    all
      .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
      .sort((a, b) => b.href.length - a.href.length)[0]?.id ?? fallbackId;

  const renderItem = (item: RailItem) => {
    const isActive = active === item.id;
    const glyph = (
      <div
        className={cn(
          'flex items-center justify-center transition-colors',
          isActive ? 'text-brand' : 'text-strong hover:text-brand'
        )}
      >
        {item.icon(isActive)}
      </div>
    );
    const tooltip = (
      <span className="bg-brand pointer-events-none absolute top-1/2 left-full ml-2 translate-x-0 -translate-y-[40%] rounded-md px-3 py-1.5 text-xs whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:opacity-100">
        {item.comingSoon ? `${item.label} (coming soon)` : item.label}
      </span>
    );

    if (item.comingSoon) {
      return (
        <button
          key={item.id}
          type="button"
          aria-disabled="true"
          onClick={(event) => event.preventDefault()}
          aria-label={`${item.label} (coming soon)`}
          className="group relative block w-full cursor-not-allowed opacity-40"
        >
          {glyph}
          {tooltip}
        </button>
      );
    }

    return (
      <Link
        key={item.id}
        href={item.href}
        aria-label={item.label}
        aria-current={isActive && pathname === item.href ? 'page' : undefined}
        className="group relative block w-full"
      >
        {glyph}
        {tooltip}
      </Link>
    );
  };

  return (
    <>
      {/* Desktop rail. The design draws it at 105px with 48px glyphs; those
          overshoot on a laptop, so it steps up with the viewport instead. */}
      <aside className="border-hairline bg-surface sticky top-0 z-40 hidden h-screen w-20 shrink-0 flex-col items-center border-r pt-6 md:flex xl:w-[105px] xl:pt-10">
        <div className="shrink-0">
          <Image
            src="/purple-logo.svg"
            alt="Logo"
            width={60}
            height={60}
            className="h-9 w-9 xl:h-12 xl:w-12"
          />
        </div>

        <div className="mt-10 flex w-full flex-col gap-8 xl:mt-16 xl:gap-12">
          {items.map(renderItem)}
        </div>

        <div className="flex-1" />

        {bottomItems.length > 0 && (
          <div className="mb-12 flex w-full flex-col gap-2 xl:mb-20">
            {bottomItems.map(renderItem)}
          </div>
        )}
      </aside>

      {/* Mobile bottom bar */}
      <nav className="pb-safe border-hairline bg-surface fixed right-0 bottom-0 left-0 z-[60] flex items-center justify-around border-t px-2 py-3 md:hidden">
        {all
          .filter((item) => !item.hideOnMobile)
          .map((item) => {
            const isActive = active === item.id;
            const className = 'flex w-[60px] flex-col items-center justify-center p-2';
            const glyph = (
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center transition-colors',
                  isActive ? 'text-brand' : 'text-strong hover:text-brand'
                )}
              >
                {item.icon(isActive)}
              </div>
            );
            return item.comingSoon ? (
              <button
                key={item.id}
                type="button"
                aria-disabled="true"
                onClick={(event) => event.preventDefault()}
                aria-label={`${item.label} (coming soon)`}
                className={cn(className, 'cursor-not-allowed opacity-40')}
              >
                {glyph}
              </button>
            ) : (
              <Link
                key={item.id}
                href={item.href}
                aria-label={item.label}
                aria-current={isActive && pathname === item.href ? 'page' : undefined}
                className={className}
              >
                {glyph}
              </Link>
            );
          })}
      </nav>
    </>
  );
}
