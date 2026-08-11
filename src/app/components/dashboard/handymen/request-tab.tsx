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
      <div className="border-hairline flex gap-8 border-b">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative px-1 py-4 text-[20px] transition-all duration-200',
                isActive ? 'text-strong font-semibold' : 'text-subtle hover:text-strong'
              )}
            >
              {tab.label}

              {isActive && (
                // Follows the text ramp so the indicator stays visible against a
                // dark page instead of being black on near-black.
                <span className="bg-strong absolute bottom-0 left-0 h-[4px] w-full rounded-t-md" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}