'use client';

import { usePathname } from 'next/navigation';
import { CustomerSidebar } from '@/app/components/dashboard/customer/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';

/**
 * Customer shell — the same chrome as the handyman and shopper routes so the
 * three sections read as one product.
 */
export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Chat needs a viewport-height container so the thread list and message
  // pane scroll independently — the same fixed shell the handyman chat uses.
  if (pathname?.startsWith('/customer/chat')) {
    return (
      <div className="flex h-screen overflow-hidden bg-surface">
        <CustomerSidebar />
        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-brand-tint md:bg-surface-subtle">
      <CustomerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav profileHref="/customer/account" searchPlaceholder="Search your requests..." />
        <main className="flex-1 pb-24 md:pb-8">
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
