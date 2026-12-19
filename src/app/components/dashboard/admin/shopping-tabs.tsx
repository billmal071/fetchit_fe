'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'orders', label: 'Orders', href: '/admin/shopping' },
  { id: 'lists', label: 'Shopping lists', href: '/admin/shopping/lists' },
] as const;

/** Switches between orders and the lists they came from, keeping the chosen person. */
export function ShoppingTabs({ current, user }: { current: 'orders' | 'lists'; user: string }) {
  return (
    <nav aria-label="Shopping" className="border-hairline -mt-2 flex gap-6 border-b">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={user ? `${tab.href}?user=${encodeURIComponent(user)}` : tab.href}
          aria-current={tab.id === current ? 'page' : undefined}
          className={cn(
            'font-ui focus-visible:ring-brand -mb-px border-b-2 px-1 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none',
            tab.id === current
              ? 'border-brand text-brand'
              : 'text-body hover:text-brand border-transparent'
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
