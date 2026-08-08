import { Suspense } from 'react';
import { SettingsShell } from '@/app/components/dashboard/handymen/settings/settings-shell';

export default function SettingsPage() {
  // SettingsShell reads the active tab from the query string, so it needs a
  // Suspense boundary to keep the route prerenderable.
  return (
    <Suspense fallback={null}>
      <SettingsShell />
    </Suspense>
  );
}
