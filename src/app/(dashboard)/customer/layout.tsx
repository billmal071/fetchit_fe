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

  // Search the list being viewed; the results page links to the other one.
  const searchHref = pathname?.startsWith('/customer/requests')
    ? '/customer/requests'
    : '/customer/shopping-requests';

  return (
    <div className="flex min-h-screen bg-brand-tint md:bg-surface-subtle">
      <CustomerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav
          profileHref="/customer/account"
          searchPlaceholder="Search your requests..."
          searchHref={searchHref}
          quickAction={{ href: '/customer/requests/new', label: 'New request' }}
        />
        <main className="flex-1 pb-24 md:pb-8">
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
