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
    <div className="flex flex-col gap-0">
      <div className="flex gap-8 border-b border-gray-200">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'py-4 px-1 font-semibold text-base transition-all duration-200',
              activeTab === tab.id
                ? 'text-black border-b-2 border-black'
                : 'text-gray-600 border-b-2 border-transparent hover:text-gray-900'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
