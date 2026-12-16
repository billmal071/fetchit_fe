'use client';

import { PlusCircle, ShoppingBasket, Wrench } from 'lucide-react';
import {
  ChatBubblesIcon,
  HomeIcon,
  SettingsGearIcon,
  WalletIcon,
} from '@/app/components/dashboard/handymen/nav-icons';
import { FEATURE_FLAG_KEYS } from '@/types/feature-flags';
import { DashboardRail, type RailItem } from '@/app/components/dashboard/shell/dashboard-rail';

// Same geometry as the handyman and shopper rails so every section feels identical.
const ICON = 'h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8 transition-colors';

const ITEMS: RailItem[] = [
  { id: 'home', label: 'Dashboard', href: '/customer', icon: (a) => <HomeIcon className={ICON} active={a} /> },
  { id: 'shopping', label: 'Shopping lists', href: '/customer/shopping-requests', flag: FEATURE_FLAG_KEYS.SHOPPER_MARKETPLACE, icon: () => <ShoppingBasket className={ICON} strokeWidth={1.5} /> },
  { id: 'requests', label: 'Handyman jobs', href: '/customer/requests', icon: () => <Wrench className={ICON} strokeWidth={1.5} /> },
  { id: 'new', label: 'New request', href: '/customer/requests/new', icon: () => <PlusCircle className={ICON} strokeWidth={1.5} />, hideOnMobile: true },
  { id: 'chat', label: 'Chat', href: '/customer/chat', icon: () => <ChatBubblesIcon className={ICON} /> },
  { id: 'wallet', label: 'Wallet', href: '/customer/wallet', icon: () => <WalletIcon className={ICON} />, hideOnMobile: true },
];

const BOTTOM_ITEMS: RailItem[] = [
  { id: 'account', label: 'Account', href: '/customer/account', icon: () => <SettingsGearIcon className={ICON} /> },
];

export function CustomerSidebar() {
  return <DashboardRail items={ITEMS} bottomItems={BOTTOM_ITEMS} fallbackId="home" />;
}
