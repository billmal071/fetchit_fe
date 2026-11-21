'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import { PushNotificationsToggle } from '@/app/components/dashboard/shell/push-notifications-toggle';
import { SettingsCard } from './settings-card';

export function PreferenceTab() {
  const { resolvedTheme, setTheme } = useTheme();
  // next-themes only knows the active theme after hydration; render the toggle
  // in its default (light) position until then to avoid a mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <>
    <SettingsCard title="Theme Mode" radius="lg">
      <div className="flex w-full items-center gap-4 py-1">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-label text-base leading-[1.6] font-semibold text-body sm:text-lg">
            Light &amp; Dark mode
          </p>
          <p className="font-label text-[13px] leading-[1.6] text-subtle">
            Light mode is default Toggle to change to dark mode
          </p>
        </div>
        <ToggleSwitch
          checked={isDark}
          onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
          aria-label="Dark mode"
        />
      </div>
    </SettingsCard>
    <SettingsCard title="Notifications" radius="lg">
      <PushNotificationsToggle />
    </SettingsCard>
    </>
  );
}
