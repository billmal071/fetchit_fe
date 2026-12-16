'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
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
  /** Only in the mobile bar, e.g. a More entry for what doesn't fit there. */
  hideOnDesktop?: boolean;
  /** Hidden while this feature flag is explicitly off (shown while flags load or fail). */
  flag?: FeatureFlagKey;
}

interface DashboardRailProps {
  items: RailItem[];
  /** Pinned to the bottom of the rail, e.g. Settings. */
  bottomItems?: RailItem[];
  /** Fallback when no item's href matches the current path. */
  fallbackId: string;
  /** Tighter spacing, for a rail with many entries. */
  compact?: boolean;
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
  compact,
}: DashboardRailProps) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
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

  // A section the mobile bar leaves out lights up the bar's own entry (More), if it has one.
  const isHidden = (id: string) => all.some((item) => item.id === id && item.hideOnMobile);
  const moreItem = all.find((item) => item.hideOnDesktop);
  const mobileActive = moreItem && isHidden(active) ? moreItem.id : active;

  const renderItem = (item: RailItem) => (
    <div
      key={item.id}
      onClick={() => router.push(item.href)}
      className="group relative w-full cursor-pointer"
    >
      <div
        className={cn(
          'flex items-center justify-center transition-colors',
          active === item.id ? 'text-brand' : 'text-strong hover:text-brand'
        )}
      >
        {item.icon(active === item.id)}
      </div>
      <span className="bg-brand pointer-events-none absolute top-1/2 left-full ml-2 translate-x-0 -translate-y-[40%] rounded-md px-3 py-1.5 text-xs whitespace-nowrap text-white opacity-0 shadow-lg transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100">
        {item.label}
      </span>
    </div>
  );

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

        <div
          className={cn(
            'flex w-full flex-col',
            compact
              ? 'mt-6 gap-5 [@media(max-height:720px)]:gap-3 [@media(min-height:860px)]:gap-7'
              : 'mt-10 gap-8 xl:mt-16 xl:gap-12'
          )}
        >
          {items.filter((item) => !item.hideOnDesktop).map(renderItem)}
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
          .map((item) => (
            <div
              key={item.id}
              onClick={() => router.push(item.href)}
              aria-label={item.label}
              className="flex w-[60px] cursor-pointer flex-col items-center justify-center p-2"
            >
              <div
                className={cn(
                  'flex h-10 w-10 items-center justify-center transition-colors',
                  mobileActive === item.id ? 'text-brand' : 'text-strong hover:text-brand'
                )}
              >
                {item.icon(mobileActive === item.id)}
              </div>
            </div>
          ))}
      </nav>
    </>
  );
}
