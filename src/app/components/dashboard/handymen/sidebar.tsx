'use client';

import { cn } from '@/lib/utils';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  HomeIcon,
  HandymanIcon,
  ChatBubblesIcon,
  WalletIcon,
  SettingsGearIcon,
} from './nav-icons';

type NavItem = 'home' | 'services' | 'chat' | 'wallet' | 'calendar' | 'settings';

const NAV_ROUTES: Record<NavItem, string> = {
  home: '/handymen',
  services: '/handymen/services',
  chat: '/handymen/chat',
  wallet: '/handymen/wallet',
  calendar: '/handymen/calendar',
  settings: '/handymen/settings',
};

function getActiveItem(pathname: string): NavItem {
  if (pathname.startsWith('/handymen/chat')) return 'chat';
  if (pathname.startsWith('/handymen/services')) return 'services';
  if (pathname.startsWith('/handymen/wallet')) return 'wallet';
  if (pathname.startsWith('/handymen/calendar')) return 'calendar';
  if (pathname.startsWith('/handymen/settings')) return 'settings';
  return 'home';
}

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const active = getActiveItem(pathname ?? '');

  // Design node 2965:799 draws the rail's glyphs at 48px; the mobile bar keeps
  // them at 24px. `active` only changes the home icon's shape (it fills), every
  // other icon just inherits the brand colour.
  const iconClass = 'h-6 w-6 md:h-12 md:w-12 transition-colors';

  const mainNavItems: Array<{ id: NavItem; icon: React.ReactNode; label: string }> = [
    {
      id: 'home',
      icon: <HomeIcon className={iconClass} active={active === 'home'} />,
      label: 'Home',
    },
    {
      id: 'services',
      icon: <HandymanIcon className={iconClass} />,
      label: 'Services',
    },
    {
      id: 'chat',
      icon: <ChatBubblesIcon className={iconClass} />,
      label: 'Chat',
    },
    {
      id: 'wallet',
      icon: <WalletIcon className={iconClass} />,
      label: 'Wallet',
    },
  ];

  const bottomNavItems: Array<{ id: NavItem; icon: React.ReactNode; label: string }> = [
    {
      id: 'settings',
      icon: <SettingsGearIcon className={iconClass} />,
      label: 'Settings',
    },
  ];

  const handleNav = (id: NavItem) => {
    router.push(NAV_ROUTES[id]);
  };

  return (
    <>
      {/* Desktop sidebar */}
      {/* 105px rail: logo at 45px from the top, the icon stack 125px below it
          with 60px gaps, settings pinned 120px off the bottom (node 2965:799). */}
      <aside className="hidden md:flex w-[105px] border-r border-hairline bg-surface flex-col items-center pt-[45px] shrink-0 h-screen sticky top-0 z-40">
        {/* Logo */}
        <div className="shrink-0">
          <Image src="/purple-logo.svg" alt="Logo" width={60} height={60} />
        </div>

        {/* Main nav */}
        <div className="flex flex-col gap-[60px] mt-[125px]">
          {mainNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="relative group cursor-pointer"
            >
              <div
                className={cn(
                  'flex items-center justify-center transition-colors',
                  active === item.id
                    ? 'text-brand'
                    : 'text-strong hover:text-brand'
                )}
              >
                {item.icon}
              </div>
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-brand px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {/* Bottom nav */}
        <div className="flex flex-col gap-2 mb-[120px]">
          {bottomNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="relative group cursor-pointer"
            >
              <div
                className={cn(
                  'flex items-center justify-center transition-colors',
                  active === item.id
                    ? 'text-brand'
                    : 'text-strong hover:text-brand'
                )}
              >
                {item.icon}
              </div>
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-brand px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-hairline flex items-center justify-around px-2 py-3 z-[60] pb-safe">
        {[...mainNavItems, ...bottomNavItems].map((item) => (
          <div
            key={item.id}
            onClick={() => handleNav(item.id)}
            className="flex flex-col items-center justify-center p-2 cursor-pointer w-[60px]"
          >
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center transition-colors',
                active === item.id ? 'text-brand' : 'text-strong hover:text-brand'
              )}
            >
              {item.icon}
            </div>
          </div>
        ))}
      </nav>
    </>
  );
}
