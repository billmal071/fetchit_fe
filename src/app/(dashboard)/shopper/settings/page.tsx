'use client';

import { SurfaceCard } from '@/app/components/dashboard/handymen/surface-card';
import { PushNotificationsToggle } from '@/app/components/dashboard/shell/push-notifications-toggle';

export default function ShopperSettingsPage() {
  return (
    <div className="flex w-full flex-col gap-4">
      <h1 className="font-heading text-strong text-lg leading-[1.4] font-bold sm:text-xl">
        Settings
      </h1>
      <SurfaceCard title="Notifications" radius="lg">
        <PushNotificationsToggle />
      </SurfaceCard>
    </div>
  );
}
