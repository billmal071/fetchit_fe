'use client';

import { cn } from '@/lib/utils';

type TabType = 'new' | 'ongoing' | 'completed';

interface RequestTabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

export function RequestTabs({ activeTab, onTabChange }: RequestTabsProps) {
  const tabs: Array<{ id: TabType; label: string }> = [
    { id: 'new', label: 'New Requests' },
    { id: 'ongoing', label: 'Ongoing' },
    { id: 'completed', label: 'Completed' },
  ];

  return (
    <div className="flex flex-col">
      <div className="flex gap-8 border-b border-gray-200">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative py-4 px-1 text-[20px] transition-all duration-200',
                isActive
                  ? 'text-black font-semibold'
                  : 'text-black hover:text-gray-900'
              )}
            >
              {tab.label}

              {isActive && (
                <span className="absolute bottom-0 left-0 w-full h-[4px] bg-black rounded-t-md" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}