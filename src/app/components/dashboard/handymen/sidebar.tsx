'use client';

import {
  HandymanIcon,
  HomeIcon,
  SettingsGearIcon,
  WalletIcon,
} from './nav-icons';
import { FEATURE_FLAG_KEYS } from '@/types/feature-flags';
import { DashboardRail, type RailItem } from '@/app/components/dashboard/shell/dashboard-rail';

// Design node 2965:799 draws the rail's glyphs at 48px; the mobile bar keeps
// them at 24px. `active` only changes the home icon's shape (it fills), every
// other icon just inherits the brand colour.
const ICON = 'h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8 transition-colors';

const ITEMS: RailItem[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/handymen',
    icon: (a) => <HomeIcon className={ICON} active={a} />,
  },
  {
    // Browsing and applying to jobs lives under Services; hidden only when the server says it is off.
    id: 'services',
    label: 'Services',
    href: '/handymen/services',
    flag: FEATURE_FLAG_KEYS.HANDYMAN_APPLICATION_FLOWS,
    icon: () => <HandymanIcon className={ICON} />,
  },
  {
    id: 'wallet',
    label: 'Wallet',
    href: '/handymen/wallet',
    comingSoon: true,
    icon: () => <WalletIcon className={ICON} />,
  },
];

const BOTTOM_ITEMS: RailItem[] = [
  {
    id: 'settings',
    label: 'Settings',
    href: '/handymen/settings',
    icon: () => <SettingsGearIcon className={ICON} />,
  },
];

export function Sidebar() {
  return <DashboardRail items={ITEMS} bottomItems={BOTTOM_ITEMS} fallbackId="home" />;
}
