'use client';

import { ClipboardList, Store } from 'lucide-react';
import {
  ChatBubblesIcon,
  HomeIcon,
  SettingsGearIcon,
  WalletIcon,
} from '@/app/components/dashboard/handymen/nav-icons';
import { FEATURE_FLAG_KEYS } from '@/types/feature-flags';
import { DashboardRail, type RailItem } from '@/app/components/dashboard/shell/dashboard-rail';

// Same geometry as the handyman rail so the two sections feel identical.
const ICON = 'h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8 transition-colors';

const ITEMS: RailItem[] = [
  {
    id: 'home',
    label: 'Dashboard',
    href: '/shopper',
    icon: (a) => <HomeIcon className={ICON} active={a} />,
  },
  {
    id: 'requests',
    label: 'Requests',
    href: '/shopper/requests',
    flag: FEATURE_FLAG_KEYS.SHOPPER_MARKETPLACE,
    icon: () => <Store className={ICON} strokeWidth={1.5} />,
  },
  {
    id: 'orders',
    label: 'Orders',
    href: '/shopper/orders',
    flag: FEATURE_FLAG_KEYS.SHOPPER_ORDERS,
    icon: () => <ClipboardList className={ICON} strokeWidth={1.5} />,
  },
  {
    id: 'messages',
    label: 'Messages',
    href: '/shopper/messages',
    comingSoon: true,
    icon: () => <ChatBubblesIcon className={ICON} />,
  },
  {
    id: 'wallet',
    label: 'Wallet',
    href: '/shopper/wallet',
    comingSoon: true,
    icon: () => <WalletIcon className={ICON} />,
  },
];

const BOTTOM_ITEMS: RailItem[] = [
  {
    id: 'settings',
    label: 'Settings',
    href: '/shopper/settings',
    icon: () => <SettingsGearIcon className={ICON} />,
  },
];

export function ShopperSidebar() {
  return <DashboardRail items={ITEMS} bottomItems={BOTTOM_ITEMS} fallbackId="home" />;
}
