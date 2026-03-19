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
    <div className="rounded-2xl bg-linear-to-r from-purple-600 to-purple-500 p-6 text-white mb-6 flex items-center justify-between gap-4">
      <div className="flex-1">
        <h2 className="text-lg font-semibold mb-1">
          {status === 'verified'
            ? 'Boost your profile to get discovered faster and attract more customers'
            : status === 'pending'
            ? 'Verification in progress'
            : 'Complete your verification to start receiving service requests.'}
        </h2>
        <p className="text-sm opacity-90">
          {status === 'verified'
            ? 'Fill in all your details and upload your portfolio'
            : status === 'pending'
            ? 'We are reviewing your details. You will be notified once complete.'
            : 'Verify your identity and complete your profile'}
        </p>
      </div>

      <Button
        onClick={onBannerClick}
        disabled={status === 'pending'}
        className="bg-yellow-400 hover:bg-yellow-500 text-purple-900 font-semibold px-8 whitespace-nowrap shrink-0 disabled:opacity-75 disabled:cursor-not-allowed"
      >
        {status === 'verified' ? 'Complete Profile' : status === 'pending' ? 'Pending Review' : 'Complete Verification'}
      </Button>
    </div>
  );
}
