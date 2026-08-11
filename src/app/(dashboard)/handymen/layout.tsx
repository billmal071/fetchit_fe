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
        <main className="flex-1 overflow-auto pb-24 md:pb-0">
          <div className="p-4 md:p-6 mb-safe">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
