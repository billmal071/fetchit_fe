'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Request } from '@/types/dashboard';
import type { KnownApplicationStatus } from '@/types/handyman';

interface RequestRowProps {
  request: Request;
  onAccept?: () => void;
  onDecline?: () => void;
  onViewDetails?: () => void;
  isBusy?: boolean;
  applicationStatus?: KnownApplicationStatus;
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

/**
 * The condensed row used by the dashboard's "New Request" preview — the same
 * data as `RequestCard` but trimmed to avatar, name, category and the two
 * actions. Full detail lives on the Job Requests page.
 */
export function RequestRow({
  request,
  onAccept,
  onDecline,
  onViewDetails,
  isBusy,
  applicationStatus,
}: RequestRowProps) {
  const { user } = request;

  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-xl border border-hairline bg-surface-subtle px-4 py-3 transition-colors hover:border-brand/30 sm:px-5 sm:py-4">
      <button
        type="button"
        onClick={onViewDetails}
        className="flex min-w-[13rem] flex-1 items-center gap-3 text-left focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        <Avatar
          className={cn(
            'h-11 w-11 shrink-0 border-2 sm:h-12 sm:w-12',
            user.isOnline ? 'border-[#00C853]' : 'border-hairline'
          )}
        >
          <AvatarImage src={user.avatar} alt="" />
          <AvatarFallback>{initialsOf(user.name)}</AvatarFallback>
        </Avatar>

        <p className="font-ui min-w-0 break-words text-sm text-body sm:text-base">
          <span className="font-heading-sans font-semibold text-strong">{user.name}</span>
          <span aria-hidden className="mx-2 text-subtle">
            •
          </span>
          <span>{user.role}</span>
        </p>
      </button>

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        {applicationStatus === 'PENDING' ? (
          <span className="font-ui text-right text-xs font-semibold text-accent-yellow-foreground sm:text-sm">
            Waiting for customer approval
          </span>
        ) : applicationStatus === 'ACCEPTED' ? (
          <span className="font-ui text-right text-xs font-semibold text-brand sm:text-sm">
            Accepted — in Ongoing
          </span>
        ) : applicationStatus === 'REJECTED' ? (
          <span className="font-ui text-right text-xs font-semibold text-body sm:text-sm">
            Customer declined
          </span>
        ) : (
          <>
            <button
              type="button"
              onClick={onDecline}
              disabled={isBusy}
              className="font-ui rounded-lg bg-surface-muted px-4 py-2.5 text-sm font-medium text-strong transition-colors hover:bg-surface-subtle disabled:opacity-50 sm:px-5"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={onAccept}
              disabled={isBusy}
              className="font-ui rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-50 sm:px-5"
            >
              Apply
            </button>
          </>
        )}
      </div>
    </div>
  );
}
