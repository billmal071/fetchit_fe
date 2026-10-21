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
  const iconClass = 'h-6 w-6 md:h-7 md:w-7 xl:h-8 xl:w-8 transition-colors';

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
      {/* The design's rail is drawn at a fixed 105px with 48px glyphs and 60px
          gaps. Those overshoot on ordinary laptop widths, so the rail steps up
          with the viewport instead of jumping straight to the mock's size. */}
      <aside className="sticky top-0 z-40 hidden h-screen w-20 shrink-0 flex-col items-center border-r border-hairline bg-surface pt-6 md:flex xl:w-[105px] xl:pt-10">
        {/* Logo */}
        <div className="shrink-0">
          <Image
            src="/purple-logo.svg"
            alt="Logo"
            width={60}
            height={60}
            className="h-9 w-9 xl:h-12 xl:w-12"
          />
        </div>

        {/* Main nav */}
        <div className="mt-10 flex w-full flex-col gap-8 xl:mt-16 xl:gap-12">
          {mainNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="group relative w-full cursor-pointer"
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
              <span className="pointer-events-none absolute left-full top-1/2 ml-2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-brand px-3 py-1.5 text-xs text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {/* Bottom nav */}
        <div className="mb-12 flex w-full flex-col gap-2 xl:mb-20">
          {bottomNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="group relative w-full cursor-pointer"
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
              <span className="pointer-events-none absolute left-full top-1/2 ml-2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-brand px-3 py-1.5 text-xs text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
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
