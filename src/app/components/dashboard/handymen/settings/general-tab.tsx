'use client';

import { useState } from 'react';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import { AccountCard } from './account-card';
import { SettingsCard } from './settings-card';

export function GeneralTab() {
  const [jobRequests, setJobRequests] = useState(false);
  const [jobCompleted, setJobCompleted] = useState(true);

  return (
    <>
      <AccountCard />
      <SettingsCard title="Notifications Preferences" radius="lg">
        <div className="flex w-full flex-col gap-4">
          <NotificationRow
            title="Job Requests"
            description="Notify me when i have new Job request"
            checked={jobRequests}
            onCheckedChange={setJobRequests}
          />
          <NotificationRow
            title="Job Completed"
            description="Notify me when Job is completed"
            checked={jobCompleted}
            onCheckedChange={setJobCompleted}
          />
        </div>
      </SettingsCard>
    </>
  );
}

interface NotificationRowProps {
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

function NotificationRow({
  title,
  description,
  checked,
  onCheckedChange,
}: NotificationRowProps) {
  return (
    <div className="flex w-full items-center gap-4 py-1">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-label text-base leading-[1.6] font-semibold text-body sm:text-lg">
          {title}
        </p>
        <p className="font-label text-[13px] leading-[1.6] text-subtle">
          {description}
        </p>
      </div>
      <ToggleSwitch
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={title}
      />
    </div>
  );
}
