'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Popover from '@radix-ui/react-popover';
import { Bell, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useInfiniteNotifications,
  useUnreadCount,
} from '@/hooks/use-notifications';
import { badgeLabel, bellAriaLabel, formatRelativeTime, safeHref } from '@/lib/notification-format';
import type { Notification } from '@/types/notifications';

const PAGE_SIZE = 20;

/**
 * Header bell with an unread badge and a dropdown of recent notifications.
 * Shared by every role's shell (Radix Popover handles focus, Escape and
 * outside-click).
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const unread = useUnreadCount();
  const count = unread.data ?? 0;
  const badge = badgeLabel(count);

  // Only fetch the list once the panel has been opened.
  const list = useInfiniteNotifications(PAGE_SIZE, { enabled: open });
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const items = (list.data?.pages ?? []).flatMap((page) =>
    Array.isArray(page?.data) ? page.data : []
  );

  const handleSelect = (item: Notification) => {
    const target = safeHref(item.href);
    const navigate = () => {
      if (target) {
        setOpen(false);
        router.push(target);
      }
    };
    if (item.read) {
      navigate();
      return;
    }
    // Mark read first, but never let a failed call strand the user.
    markRead.mutate({ id: item.id, wasUnread: true }, { onSettled: navigate });
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={bellAriaLabel(count)}
          className="text-body border-hairline hover:bg-surface-subtle relative flex h-10 w-10 items-center justify-center rounded-full border transition-colors md:h-11 md:w-11"
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {badge && (
            <span
              aria-hidden="true"
              className="bg-accent-yellow text-accent-yellow-foreground absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold"
            >
              {badge}
            </span>
          )}
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          aria-label="Notifications"
          className="bg-surface-raised border-hairline z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border shadow-lg"
        >
          <div className="border-hairline flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-strong text-sm font-semibold">Notifications</h2>
            <button
              type="button"
              onClick={() => markAll.mutate()}
              disabled={count === 0 || markAll.isPending}
              className="text-brand text-xs font-medium hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
            >
              Mark all as read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {list.isLoading ? (
              <div
                role="status"
                className="text-muted flex items-center justify-center gap-2 px-4 py-8 text-sm"
              >
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading notifications
              </div>
            ) : list.isError && items.length === 0 ? (
              <div role="alert" className="px-4 py-8 text-center text-sm">
                <p className="text-body">Could not load notifications.</p>
                <button
                  type="button"
                  onClick={() => list.refetch()}
                  className="text-brand mt-2 text-xs font-medium hover:underline"
                >
                  Try again
                </button>
              </div>
            ) : items.length === 0 ? (
              <p className="text-muted px-4 py-8 text-center text-sm">You&apos;re all caught up.</p>
            ) : (
              <ul>
                {items.map((item) => (
                  <li key={item.id} className="border-hairline border-b last:border-b-0">
                    <button
                      type="button"
                      onClick={() => handleSelect(item)}
                      className={cn(
                        'hover:bg-surface-subtle focus-visible:bg-surface-subtle flex w-full gap-3 px-4 py-3 text-left transition-colors focus-visible:outline-none',
                        !item.read && 'bg-brand/5'
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                          item.read ? 'bg-transparent' : 'bg-brand'
                        )}
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          className={cn(
                            'text-strong block text-sm',
                            item.read ? 'font-normal' : 'font-semibold'
                          )}
                        >
                          {item.read ? null : <span className="sr-only">Unread: </span>}
                          {item.title}
                        </span>
                        {item.body && (
                          <span className="text-body mt-0.5 line-clamp-2 block text-xs">
                            {item.body}
                          </span>
                        )}
                        <span className="text-muted mt-1 block text-[11px]">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {list.hasNextPage && (
              <div className="border-hairline border-t px-4 py-2 text-center">
                <button
                  type="button"
                  onClick={() => list.fetchNextPage()}
                  disabled={list.isFetchingNextPage}
                  className="text-brand text-xs font-medium hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
                >
                  {list.isFetchingNextPage ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
