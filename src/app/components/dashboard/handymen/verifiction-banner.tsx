'use client';

import { Button } from '@/components/ui/button';

interface VerificationBannerProps {
  isVerified: boolean;
  onBannerClick: () => void;
}

export function VerificationBanner({
  isVerified,
  onBannerClick,
}: VerificationBannerProps) {
  return (
    <div className="rounded-2xl bg-linear-to-r from-purple-600 to-purple-500 p-6 text-white mb-6 flex items-center justify-between gap-4">
      <div className="flex-1">
        <h2 className="text-lg font-semibold mb-1">
          {isVerified
            ? 'Boost your profile to get discovered faster and attract more customers'
            : 'Complete your verification to start receiving service requests.'}
        </h2>
        <p className="text-sm opacity-90">
          {isVerified
            ? 'Fill in all your details and upload your portfolio'
            : 'Verify your identity and complete your profile'}
        </p>
      </div>

      <Button
        onClick={onBannerClick}
        className="bg-yellow-400 hover:bg-yellow-500 text-purple-900 font-semibold px-8 whitespace-nowrap shrink-0"
      >
        {isVerified ? 'Complete Profile' : 'Complete Verification'}
      </Button>
    </div>
  );
}
