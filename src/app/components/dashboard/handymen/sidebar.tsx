'use client';

import { Home, Wrench, Calendar, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useState } from 'react';

type NavItem = 'home' | 'services' | 'messages' | 'calendar' | 'settings' | 'help';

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
    { id: 'home', icon: <Home className="h-6 w-6" />, label: 'Home' },
    { id: 'services', icon: <Wrench className="h-6 w-6" />, label: 'Services' },
    { id: 'calendar', icon: <Calendar className="h-6 w-6" />, label: 'Calendar' },
  ];

  const bottomNavItems: Array<{
    id: NavItem;
    icon: React.ReactNode;
    label: string;
  }> = [
    { id: 'settings', icon: <Settings className="h-6 w-6" />, label: 'Settings' },
  ];

  return (
    <aside className="w-20 border-r border-gray-200 bg-white flex flex-col items-center py-6 px-4">
      {/* Logo */}
      <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-purple-600 to-purple-700 flex items-center justify-center mb-12">
        <span className="text-white font-bold text-lg">S</span>
      </div>

      {/* Main Nav Items */}
      <div className="flex flex-col gap-2">
        {mainNavItems.map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            size="icon"
            onClick={() => setActive(item.id)}
            className={cn(
              'h-12 w-12 rounded-lg transition-colors',
              active === item.id
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'text-gray-600 hover:bg-gray-100'
            )}
            title={item.label}
          >
            {item.icon}
          </Button>
        ))}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom Nav Items */}
      <div className="flex flex-col gap-2">
        {bottomNavItems.map((item) => (
          <Button
            key={item.id}
            variant="ghost"
            size="icon"
            onClick={() => setActive(item.id)}
            className={cn(
              'h-12 w-12 rounded-lg transition-colors',
              active === item.id
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'text-gray-600 hover:bg-gray-100'
            )}
            title={item.label}
          >
            {item.icon}
          </Button>
        ))}
      </div>
    </aside>
  );
}
