'use client';

import { ShieldCheck, ShoppingBag, SlidersHorizontal, ToggleRight } from 'lucide-react';
import { HomeIcon } from '@/app/components/dashboard/handymen/nav-icons';
import { DashboardRail, type RailItem } from '@/app/components/dashboard/shell/dashboard-rail';

// Same geometry as the other dashboard rails.
const ICON = 'h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8 transition-colors';

const ITEMS: RailItem[] = [
  {
    id: 'home',
    label: 'Dashboard',
    href: '/admin',
    icon: (a) => <HomeIcon className={ICON} active={a} />,
  },
  {
    id: 'verifications',
    label: 'Handyman verification',
    href: '/admin/verifications',
    icon: () => <ShieldCheck className={ICON} strokeWidth={1.5} />,
  },
  {
    id: 'shoppers',
    label: 'Shopper applications',
    href: '/admin/shoppers',
    icon: () => <ShoppingBag className={ICON} strokeWidth={1.5} />,
  },
  {
    id: 'shopping-config',
    label: 'Shopping configuration',
    href: '/admin/shopping-config',
    icon: () => <SlidersHorizontal className={ICON} strokeWidth={1.5} />,
  },
  {
    id: 'feature-flags',
    label: 'Feature flags',
    href: '/admin/feature-flags',
    icon: () => <ToggleRight className={ICON} strokeWidth={1.5} />,
  },
];

export function AdminSidebar() {
  return <DashboardRail items={ITEMS} fallbackId="home" />;
}
