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
    <div className="flex w-full flex-col items-center justify-center px-4 py-10 text-center sm:py-20">
      <div className="flex w-full max-w-[565px] flex-col items-center gap-6 sm:gap-[35px]">
        <Image
          src="/images/empty-state.svg"
          alt=""
          width={209}
          height={166}
          unoptimized
          className="h-auto w-[160px] max-w-full sm:w-[209px]"
          priority
        />
        <p className="font-heading text-base leading-normal font-medium text-[#282828] sm:text-[20px]">
          {message}
        </p>
      </div>
    </div>
  );
}
