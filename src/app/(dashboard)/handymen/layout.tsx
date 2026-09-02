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

  // Chat keeps the fixed shell on purpose: the thread list and the message pane
  // scroll independently, which only works against a viewport-height container.
  if (isChatPage) {
    return (
      <div className="flex h-screen overflow-hidden bg-surface">
        <Sidebar />
        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    );
  }

  return (
    // The document scrolls, so the scrollbar sits at the window's right edge
    // rather than inside a nested pane. The rail and top nav are sticky, so
    // they still stay put while the content moves under them.
    <div className="flex min-h-screen bg-brand-tint md:bg-surface-subtle">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav />
        <main className="flex-1 pb-24 md:pb-8">
          {/* One container for every handyman page, so the gutters and content
              width match across dashboard, job requests, profile and settings
              instead of each page picking its own max-width. */}
          <div className="mb-safe mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
