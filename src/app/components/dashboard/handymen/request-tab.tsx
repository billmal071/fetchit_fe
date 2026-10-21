'use client';

import { cn } from '@/lib/utils';

type TabType = 'new' | 'ongoing' | 'completed';

interface RequestTabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  /** Relabel the three tabs; the shopper orders list reuses the strip. */
  labels?: Partial<Record<TabType, string>>;
}

const DEFAULT_LABELS: Record<TabType, string> = {
  new: 'New Requests',
  ongoing: 'Ongoing',
  completed: 'Completed',
};

export function RequestTabs({ activeTab, onTabChange, labels }: RequestTabsProps) {
  const tabs: Array<{ id: TabType; label: string }> = (
    ['new', 'ongoing', 'completed'] as const
  ).map((id) => ({ id, label: labels?.[id] ?? DEFAULT_LABELS[id] }));

  return (
    <div className="flex flex-col">
      <div className="border-hairline flex gap-6 overflow-x-auto border-b sm:gap-8">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'relative px-1 py-3 text-sm transition-all duration-200 sm:text-base',
                isActive ? 'text-strong font-semibold' : 'text-subtle hover:text-strong'
              )}
            >
              {tab.label}

              {isActive && (
                // Follows the text ramp so the indicator stays visible against a
                // dark page instead of being black on near-black.
                <span className="bg-strong absolute bottom-0 left-0 h-[3px] w-full rounded-t-md" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}