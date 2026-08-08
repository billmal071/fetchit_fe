'use client';

import type { ReactNode } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Request } from '@/types/dashboard';
import { MessageCircle, Trash2, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RequestCardProps {
  request: Request;
  tabType: 'new' | 'ongoing' | 'completed';
  onViewDetails?: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  onComplete?: () => void;
  onChat?: () => void;
  onDelete?: () => void;
  /** Renders the design's "Cancel Request" pill (Jobs page, node 3440:468). */
  onCancel?: () => void;
}

type PillVariant = 'accept' | 'neutral' | 'danger';

const PILL_VARIANTS: Record<PillVariant, string> = {
  accept: 'bg-[#6639CA] text-white hover:bg-[#5730AE]',
  neutral: 'bg-[#F3F3F6] text-[#010101] hover:bg-[#E7E7EE]',
  danger: 'bg-[rgba(255,22,22,0.06)] text-[#C90000] hover:bg-[rgba(255,22,22,0.12)]',
};

/** Design pill: 40x20 padding, 20px radius, Inter SemiBold 20px. */
function ActionPill({
  variant,
  onClick,
  children,
}: {
  variant: PillVariant;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'font-ui flex shrink-0 items-center justify-center gap-2 rounded-[20px] px-6 py-3 text-base font-semibold whitespace-nowrap transition-colors lg:px-10 lg:py-5 lg:text-xl',
        'focus-visible:ring-2 focus-visible:ring-[#6639CA] focus-visible:ring-offset-2 focus-visible:outline-none',
        PILL_VARIANTS[variant]
      )}
    >
      {children}
    </button>
  );
}

export function RequestCard({
  request,
  tabType,
  onViewDetails,
  onAccept,
  onDecline,
  onComplete,
  onChat,
  onDelete,
  onCancel,
}: RequestCardProps) {
  const { user } = request;
  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  return (
    <div className="w-full overflow-hidden rounded-[15px] border-[0.5px] border-[#C3C3C3] bg-white p-5 transition-shadow hover:shadow-md sm:p-[35px]">
      <div className="flex w-full flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        {/* Left - user info */}
        <div className="flex min-w-0 items-center gap-[15px]">
          <Avatar
            className={cn(
              'h-[70px] w-[70px] shrink-0 border-2 sm:h-[90px] sm:w-[90px]',
              user.isOnline ? 'border-[#00FF00]' : 'border-[#D9D9D9]'
            )}
          >
            <AvatarImage src={user.avatar} alt={user.name} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-col gap-2 lg:w-[237px] lg:gap-[15px]">
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="font-heading-sans truncate text-xl leading-normal font-semibold text-black sm:text-[25px]">
                {user.name}
              </h3>
              <p className="font-ui text-xs leading-normal font-medium text-[#434343]">
                Service requested:{' '}
                <span className="text-[#010101]">{user.role}</span>
              </p>
            </div>

            <div className="font-ui flex flex-wrap items-center gap-x-[7px] gap-y-1 text-[10.345px] leading-normal text-[#434343]">
              <span>{user.location}</span>
              <span aria-hidden className="h-[3.5px] w-[3.5px] rounded-full bg-[#434343]" />
              <span>
                {new Date(request.createdAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit',
                })}
              </span>
              {user.distance && (
                <>
                  <span aria-hidden className="h-[3.5px] w-[3.5px] rounded-full bg-[#434343]" />
                  <span>{user.distance}km away</span>
                </>
              )}

              {tabType === 'new' && onViewDetails && (
                <button
                  type="button"
                  onClick={onViewDetails}
                  className="ml-2 flex items-center gap-1 text-[#6639CA] transition-colors hover:text-[#5730AE]"
                >
                  View details <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right - actions */}
        <div className="flex shrink-0 flex-wrap items-center gap-3 lg:gap-[30px]">
          {/* A cancellable request shows only this pill, as in the design. */}
          {onCancel ? (
            <ActionPill variant="danger" onClick={onCancel}>
              Cancel Request
            </ActionPill>
          ) : null}

          {!onCancel && tabType === 'new' && (
            <>
              <ActionPill variant="neutral" onClick={onDecline}>
                Decline
              </ActionPill>
              <ActionPill variant="accept" onClick={onAccept}>
                Accept
              </ActionPill>
            </>
          )}

          {!onCancel && tabType === 'ongoing' && (
            <>
              <ActionPill variant="neutral" onClick={onChat}>
                <MessageCircle className="h-4 w-4" />
                Chat
              </ActionPill>
              <ActionPill variant="accept" onClick={onComplete}>
                Complete
              </ActionPill>
            </>
          )}

          {!onCancel && tabType === 'completed' && (
            <ActionPill variant="danger" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
              Delete
            </ActionPill>
          )}
        </div>
      </div>
    </div>
  );
}
