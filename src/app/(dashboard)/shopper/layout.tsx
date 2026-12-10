'use client';

import { usePathname } from 'next/navigation';
import { ShopperSidebar } from '@/app/components/dashboard/shopper/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';

/**
 * Personal Shopper shell — the same chrome as the handyman route, per the
 * PRD's requirement to reuse the existing design system rather than invent a
 * second visual language.
 */
export default function ShopperLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMessagesPage = pathname?.startsWith('/shopper/messages');
  const isOnboarding = pathname?.startsWith('/shopper/onboarding');

  // Onboarding is a standalone application flow with its own header, like the
  // handyman form — no rail or top nav until the shopper is inside the app.
  if (isOnboarding) return <>{children}</>;

  // Messaging keeps a fixed shell: the thread list and message pane scroll
  // independently, which needs a viewport-height container.
  if (isMessagesPage) {
    return (
      <div className="flex h-screen overflow-hidden bg-surface">
        <ShopperSidebar />
        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-brand-tint md:bg-surface-subtle">
      <ShopperSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          profileHref="/shopper/settings"
          searchPlaceholder="Search shopping requests..."
        />
        <main className="flex-1 pb-24 md:pb-8">
          {/* One container for every shopper page, matching the handyman route. */}
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
