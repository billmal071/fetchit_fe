'use client';

import { Home, Wrench, Calendar, Settings, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import Image from 'next/image';

type NavItem = 'home' | 'services' | 'wallet' | 'calendar' | 'settings' | 'help';

interface SidebarProps {
  activeItem?: NavItem;
}

export function Sidebar({ activeItem = 'home' }: SidebarProps) {
  const [active, setActive] = useState<NavItem>(activeItem);

  const mainNavItems: Array<{
    id: NavItem;
    icon: React.ReactNode;
    label: string;
  }> = [
    { id: 'home', icon: <Home className="h-6 w-6 md:h-12 md:w-12 transition-all" strokeWidth={1.5} />, label: 'Home' },
    { id: 'services', icon: <Wrench className="h-6 w-6 md:h-12 md:w-12 transition-all" strokeWidth={1.5} />, label: 'Services' },
    { id: 'wallet', icon: <Wallet className="h-6 w-6 md:h-12 md:w-12 transition-all" strokeWidth={1.5} />, label: 'Wallet' },
    { id: 'calendar', icon: <Calendar className="h-6 w-6 md:h-12 md:w-12 transition-all" strokeWidth={1.5} />, label: 'Calendar' },
  ];

  const bottomNavItems: Array<{
    id: NavItem;
    icon: React.ReactNode;
    label: string;
  }> = [
    { id: 'settings', icon: <Settings className="h-6 w-6 md:h-12 md:w-12 transition-all" strokeWidth={1.5} />, label: 'Settings' },
  ];

  return (
    <>
      <aside className="hidden md:flex w-20 border-r border-gray-200 bg-white flex-col items-center py-6 px-4 shrink-0 h-screen sticky top-0 z-40">
        {/* Logo */}
        <div className="mb-[125px]">
          <Image src="/purple-logo.svg" alt="Logo" width={50} height={50} />
        </div>

        {/* Main Nav Items */}
        <div className="flex flex-col gap-[66px]">
          {mainNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => setActive(item.id)}
              className="relative group cursor-pointer"
            >
              {/* Icon */}
              <div
                className={cn(
                  'h-12 w-12 rounded-lg transition-colors flex items-center justify-center',
                  active === item.id
                    ? 'bg-black text-white'
                    : 'text-gray-600 hover:text-gray-900'
                )}
              >
                {item.icon}
              </div>

              {/* Tooltip */}
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-[#6639CA] px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Bottom Nav Items */}
        <div className="flex flex-col gap-2 mb-[66px]">
          {bottomNavItems.map((item) => (
            <div
              key={item.id}
              onClick={() => setActive(item.id)}
              className="relative group cursor-pointer"
            >
              {/* Icon */}
              <div
                className={cn(
                  'h-12 w-12 rounded-lg transition-colors flex items-center justify-center',
                  active === item.id
                    ? 'bg-black text-white'
                    : 'text-gray-600 hover:text-gray-900'
                )}
              >
                {item.icon}
              </div>

              {/* Tooltip */}
              <span className="pointer-events-none absolute left-16 top-1/2 -translate-y-[40%] translate-x-0 whitespace-nowrap rounded-md bg-[#6639CA] px-4 py-2 text-base text-white opacity-0 shadow-lg transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-1">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 flex items-center justify-around px-2 py-3 z-[60] pb-safe">
        {mainNavItems.map((item) => (
          <div
            key={item.id}
            onClick={() => setActive(item.id)}
            className="flex flex-col items-center justify-center p-2 cursor-pointer w-[60px]"
          >
            <div
              className={cn(
                'rounded-lg transition-colors flex items-center justify-center w-10 h-10',
                active === item.id
                  ? 'bg-black text-white'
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