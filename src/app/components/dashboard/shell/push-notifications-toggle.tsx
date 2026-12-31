'use client';

import { ToggleSwitch } from '@/app/components/shared/toggle-switch';
import { useMounted } from '@/hooks/use-mounted';
import { usePushNotifications } from '@/hooks/use-push-notifications';

/**
 * "Browser notifications" settings row. Says why when the browser can't do push
 * or the server has push turned off. Permission is only requested when the user
 * flips the switch.
 */
export function PushNotificationsToggle() {
  const { status, busy, enable, disable } = usePushNotifications();
  // Push support is unknown during SSR, so don't claim it is missing until mounted.
  const mounted = useMounted();

  if (status === 'unsupported' || status === 'disabled-by-server') {
    if (!mounted) return null;
    return (
      <p className="font-label text-subtle py-1 text-[13px] leading-[1.6]">
        {status === 'unsupported'
          ? 'This browser doesn’t support notifications.'
          : 'Browser notifications aren’t available right now.'}
      </p>
    );
  }

  const subscribed = status === 'subscribed';

  return (
    <div className="flex w-full items-center gap-4 py-1">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-label text-body text-base leading-[1.6] font-semibold sm:text-lg">
          Browser notifications
        </p>
        <p className="font-label text-subtle text-[13px] leading-[1.6]">
          {status === 'denied'
            ? 'Notifications are blocked for this site. Allow them in your browser settings to turn this on.'
            : 'Get alerts on this device when something needs your attention.'}
        </p>
      </div>
      <ToggleSwitch
        checked={subscribed}
        busy={busy}
        disabled={status === 'loading' || status === 'denied'}
        onCheckedChange={(checked) => void (checked ? enable() : disable())}
        aria-label="Browser notifications"
      />
    </div>
  );
}
