'use client';

import { Button } from '@/components/ui/button';

interface VerificationBannerProps {
  status: 'unverified' | 'pending' | 'verified';
  onBannerClick: () => void;
}

export function VerificationBanner({
  status,
  onBannerClick,
}: VerificationBannerProps) {
  return (
    <div
      className="relative rounded-2xl mb-6 flex-col items-center justify-between p-[30px] text-white lg:w-[854px] lg:h-[200px] bg-cover bg-center bg-no-repeat"
      style={{
        backgroundImage: "url('/banner-bg.png')",
      }}
    >
    
      <div className="absolute inset-0 rounded-2xl bg-black/30" />

      {/* Content */}
      <div className="relative z-10 lg:max-w-[600px]">
        <h2 className="lg:text-[30px] text-[20px] font-medium">
          {status === 'verified'
            ? 'Boost your profile to get discovered faster and attract more customers'
            : status === 'pending'
            ? 'Verification in progress'
            : 'Complete your verification to start receiving service requests.'}
        </h2>
      </div>

      {/* Button */}
      <div className="relative z-10 flex justify-end">
        <Button
          onClick={onBannerClick}
          disabled={status === 'pending'}
          className="!bg-accent-yellow hover:bg-accent-yellow text-accent-yellow-foreground font-medium lg:text-[20px] text-[15px] px-8 whitespace-nowrap shrink-0 disabled:opacity-75 disabled:cursor-not-allowed !rounded-full lg:h-[68px]"
        >
          {status === 'verified'
            ? 'Complete Profile'
            : status === 'pending'
            ? 'Pending Review'
            : 'Complete Verification'}
        </Button>
      </div>
    </div>
  );
}