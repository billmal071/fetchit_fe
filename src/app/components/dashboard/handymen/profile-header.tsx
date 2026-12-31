'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { Loader2, PencilLine } from 'lucide-react';
import { cn } from '@/lib/utils';

const COVER_FALLBACK = '/images/settings/account-cover.jpg';
const AVATAR_FALLBACK = '/images/settings/avatar-default.png';

interface ProfileHeaderProps {
  name?: string;
  /** Rendered right after the name, e.g. a verified badge. */
  nameBadge?: ReactNode;
  /** Secondary line under the name — a handle, email or role. */
  subtitle?: string;
  avatarUrl?: string;
  coverUrl?: string;
  /** Wire this up to make the avatar click-to-change. */
  onAvatarClick?: () => void;
  isAvatarBusy?: boolean;
  /** Trailing control, e.g. an Edit pill or button. */
  action?: ReactNode;
  className?: string;
}

/**
 * Cover photo with an overlapping round avatar, then name + subtitle.
 *
 * Shared by Settings → Account and the handyman profile page so a user's
 * profile looks the same wherever it appears. The cover is decorative: the API
 * has no field for it, so it always renders the bundled image.
 */
export function ProfileHeader({
  name,
  nameBadge,
  subtitle,
  avatarUrl,
  coverUrl = COVER_FALLBACK,
  onAvatarClick,
  isAvatarBusy,
  action,
  className,
}: ProfileHeaderProps) {
  const isInteractive = Boolean(onAvatarClick);

  const avatar = (
    <>
      <Image
        src={avatarUrl || AVATAR_FALLBACK}
        alt=""
        width={88}
        height={88}
        unoptimized={Boolean(avatarUrl)}
        className="h-full w-full object-cover"
      />
      {isInteractive && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
          {isAvatarBusy ? (
            <Loader2 className="h-5 w-5 animate-spin text-white" />
          ) : (
            <PencilLine className="h-5 w-5 text-white" strokeWidth={1.5} />
          )}
        </span>
      )}
    </>
  );

  const avatarClasses =
    'group relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border-4 border-surface bg-surface-muted sm:h-[88px] sm:w-[88px]';

  return (
    <div className={cn('flex w-full flex-col', className)}>
      <div className="relative h-[110px] w-full overflow-hidden rounded-2xl sm:h-[133px]">
        <Image
          src={coverUrl}
          alt=""
          fill
          sizes="(max-width: 1024px) 100vw, 640px"
          className="object-cover"
          priority
        />
      </div>

      {/* The avatar rides up over the cover's bottom edge. */}
      <div className="@container -mt-9 flex flex-wrap items-start gap-3 px-2 sm:-mt-11 sm:gap-4">
        {isInteractive ? (
          <button
            type="button"
            onClick={onAvatarClick}
            disabled={isAvatarBusy}
            aria-label="Change profile photo"
            className={cn(
              avatarClasses,
              'focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none'
            )}
          >
            {avatar}
          </button>
        ) : (
          <div className={avatarClasses}>{avatar}</div>
        )}

        {/* Drops below the avatar when 9rem does not fit beside it. */}
        <div className="flex min-w-[min(9rem,100%)] flex-1 flex-wrap items-end justify-between gap-3 pt-10 pb-1 sm:pt-12 @max-[14.25rem]:pt-0">
          <div className="flex min-w-[min(9rem,100%)] flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="font-heading-sans min-w-0 wrap-anywhere text-base leading-[1.2] font-bold text-strong sm:text-lg">
                {name || 'Handyman Professional'}
              </p>
              {nameBadge}
            </div>
            {subtitle && (
              <p className="font-ui wrap-anywhere text-xs leading-[1.2] font-medium text-subtle">
                {subtitle}
              </p>
            )}
          </div>
          {action}
        </div>
      </div>
    </div>
  );
}
