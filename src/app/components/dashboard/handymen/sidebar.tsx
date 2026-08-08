'use client';

import { Home, Wrench, Calendar, Settings, Wallet, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePathname, useRouter } from 'next/navigation';
import Image from 'next/image';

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

  const mainNavItems: Array<{ id: NavItem; icon: React.ReactNode; label: string }> = [
    {
      id: 'home',
      icon: <Home className="h-6 w-6 md:h-7 md:w-7 transition-all" strokeWidth={1.5} />,
      label: 'Home',
    },
    {
      id: 'services',
      icon: <Wrench className="h-6 w-6 md:h-7 md:w-7 transition-all" strokeWidth={1.5} />,
      label: 'Services',
    },
    {
      id: 'chat',
      icon: <MessageCircle className="h-6 w-6 md:h-7 md:w-7 transition-all" strokeWidth={1.5} />,
      label: 'Chat',
    },
    {
      id: 'wallet',
      icon: <Wallet className="h-6 w-6 md:h-7 md:w-7 transition-all" strokeWidth={1.5} />,
      label: 'Wallet',
    },
  ];

  const bottomNavItems: Array<{ id: NavItem; icon: React.ReactNode; label: string }> = [
    {
      id: 'settings',
      icon: <Settings className="h-6 w-6 md:h-7 md:w-7 transition-all" strokeWidth={1.5} />,
      label: 'Settings',
    },
  ];

  const handleNav = (id: NavItem) => {
    router.push(NAV_ROUTES[id]);
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex w-20 border-r border-gray-200 bg-white flex-col items-center py-6 px-4 shrink-0 h-screen sticky top-0 z-40">
        {/* Logo */}
        <div className="mb-12">
          <Image src="/purple-logo.svg" alt="Logo" width={50} height={50} />
        </div>

        {/* Main nav */}
        <div className="flex flex-col gap-8">
          {mainNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="relative group cursor-pointer"
            >
              <div
                className={cn(
                  'h-12 w-12 rounded-lg transition-colors flex items-center justify-center',
                  active === item.id
                    ? 'bg-[#6639CA] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                )}
              >
                {item.icon}
              </div>
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-[#6639CA] px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        <div className="flex-1" />

        {/* Bottom nav */}
        <div className="flex flex-col gap-2 mb-[66px]">
          {bottomNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNav(item.id)}
              className="relative group cursor-pointer"
            >
              <div
                className={cn(
                  'h-12 w-12 rounded-lg transition-colors flex items-center justify-center',
                  active === item.id
                    ? 'bg-[#6639CA] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                )}
              >
                {item.icon}
              </div>
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-[#6639CA] px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex items-center justify-around px-2 py-3 z-[60] pb-safe">
        {[...mainNavItems, ...bottomNavItems].map((item) => (
          <div
            key={item.id}
            onClick={() => handleNav(item.id)}
            className="flex flex-col items-center justify-center p-2 cursor-pointer w-[60px]"
          >
            <div
              className={cn(
                'rounded-lg transition-colors flex items-center justify-center w-10 h-10',
                active === item.id
                  ? 'bg-[#6639CA] text-white'
                  : 'text-gray-600 hover:text-gray-900'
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
