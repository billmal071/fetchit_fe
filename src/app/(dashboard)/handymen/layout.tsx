'use client';

import { usePathname } from 'next/navigation';
import { Sidebar } from '@/app/components/dashboard/handymen/sidebar';
import { TopNav } from '@/app/components/dashboard/handymen/top-nav';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isChatPage = pathname?.startsWith('/handymen/chat');

  if (isChatPage) {
    return (
      <div className="flex h-screen overflow-hidden bg-surface">
        <Sidebar />
        <div className="flex-1 overflow-hidden min-w-0">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-brand-tint md:bg-surface-subtle overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden relative">
        <TopNav />
        {/* From md up the viewport height is the budget: main never scrolls and
            each page owns which of its own regions gets the overflow. Below md
            the page scrolls normally so nested scroll areas don't fight touch. */}
        <main className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden pb-24 md:pb-0">
          <div className="p-4 md:h-full md:p-6 mb-safe">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
