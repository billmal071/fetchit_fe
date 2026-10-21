'use client';

import Image from 'next/image';

interface EmptyStateProps {
  message?: string;
}

/**
 * Design node 2812:587 — a 209.307x165.5 illustration above a 20px Ubuntu
 * Medium caption, stacked with a 35px gap in a 565px column.
 */
export function EmptyState({
  message = 'Complete your profile to start getting discovered by customers.',
}: EmptyStateProps) {
  return (
    <div className="flex w-full flex-col items-center justify-center px-4 py-6 text-center sm:py-10">
      <div className="flex w-full max-w-[565px] flex-col items-center justify-center gap-6 sm:gap-8">
        {/* Shrinkable: when the viewport is short the illustration gives up
            height (object-contain keeps the ratio) rather than pushing the
            caption out of view and forcing the page to scroll. */}
        <Image
          src="/images/empty-state.svg"
          alt=""
          width={209}
          height={166}
          unoptimized
          className="h-auto w-[140px] max-w-full object-contain sm:w-[180px]"
          priority
        />
        <p className="font-heading text-sm leading-normal font-medium text-strong sm:text-base">
          {message}
        </p>
      </div>
    </div>
  );
}
