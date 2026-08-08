'use client';

import { useState } from 'react';
import Image from 'next/image';
import { PencilLine } from 'lucide-react';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import { SettingsCard, EditPillButton } from './settings-card';

export interface AccountDetails {
  name: string;
  handle: string;
  email: string;
  avatarUrl: string;
  coverUrl: string;
}

/** Placeholder content from the design until the profile API is wired up. */
const DEFAULT_ACCOUNT: AccountDetails = {
  name: 'Peter Parker',
  handle: '@parker',
  email: 'peterparker2012@gmail.com',
  avatarUrl: '/images/settings/avatar-default.png',
  coverUrl: '/images/settings/account-cover.jpg',
};

interface GeneralTabProps {
  account?: AccountDetails;
}

export function GeneralTab({ account = DEFAULT_ACCOUNT }: GeneralTabProps) {
  const [jobRequests, setJobRequests] = useState(false);
  const [jobCompleted, setJobCompleted] = useState(true);

  return (
    <>
      <SettingsCard title="Account" radius="xl">
        <div className="flex w-full flex-col gap-4">
          {/* Cover photo with its edit affordance */}
          <div className="relative h-[110px] w-full overflow-hidden rounded-2xl sm:h-[133px]">
            <Image
              src={account.coverUrl}
              alt=""
              fill
              sizes="(max-width: 1024px) 100vw, 640px"
              className="object-cover"
              priority
            />
            <button
              type="button"
              aria-label="Change cover photo"
              className="absolute top-4 right-4 rounded-full bg-[#F5F5F5] p-1 transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-[#6639CA] focus-visible:outline-none sm:top-7 sm:right-7"
            >
              <PencilLine className="h-5 w-5 text-[#282828]" strokeWidth={1.5} />
            </button>
          </div>

          {/* Name + handle */}
          <div className="flex w-full items-center gap-2 px-2">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <Image
                src={account.avatarUrl}
                alt=""
                width={60}
                height={60}
                className="h-[60px] w-[60px] shrink-0 rounded-full object-cover"
              />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-ui truncate text-sm leading-[1.2] font-bold text-[#262626]">
                  {account.name}
                </p>
                <p className="font-ui truncate text-xs leading-[1.2] font-medium text-[#D4D4D4]">
                  {account.handle}
                </p>
              </div>
            </div>
            <EditPillButton label="profile" />
          </div>

          {/* Email */}
          <div className="flex w-full items-center gap-4 px-2 py-1">
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-label text-base leading-[1.4] text-[#171717]">Email</p>
              <p className="font-label truncate text-[13px] leading-[1.6] text-[#A3A3A3]">
                {account.email}
              </p>
            </div>
            <EditPillButton label="email address" />
          </div>
        </div>
      </SettingsCard>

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
        <p className="font-label text-base leading-[1.6] font-semibold text-[#404040] sm:text-lg">
          {title}
        </p>
        <p className="font-label text-[13px] leading-[1.6] text-[#8F8F8F]">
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
