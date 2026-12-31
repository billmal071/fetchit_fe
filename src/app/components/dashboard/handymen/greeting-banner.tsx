'use client';

import { Button } from '@/components/ui/button';
import type { BannerStatus } from '@/lib/handyman-adapters';

interface GreetingBannerProps {
  name?: string;
  status: BannerStatus;
  onAction: () => void;
  isLoading?: boolean;
}

/** Local time of day drives the greeting, matching the design's "Good Morning". */
function greetingFor(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

const COPY: Record<BannerStatus, { subtitle: string; cta: string }> = {
  unverified: {
    subtitle: 'Complete your verification to start receiving service requests',
    cta: 'Complete Profile',
  },
  pending: {
    subtitle: 'Your documents are with our team — we’ll let you know as soon as they’re reviewed',
    cta: 'Pending Review',
  },
  verified: {
    subtitle: 'Boost your profile to get discovered faster and attract more customers',
    cta: 'Complete Profile',
  },
};

/**
 * The hero at the top of the handyman dashboard: greeting, a one-line nudge,
 * and the CTA into the verification form.
 *
 * Carries the same /banner-bg.png photo the earlier dashboard banner used,
 * with a dark scrim over it so the white text stays legible in both themes.
 */
export function GreetingBanner({ name, status, onAction, isLoading }: GreetingBannerProps) {
  const { subtitle, cta } = COPY[status];
  const firstName = name?.trim().split(/\s+/)[0];

  return (
    <section
      className="relative overflow-hidden rounded-2xl bg-brand-tint bg-cover bg-center bg-no-repeat px-5 py-6 sm:px-8 sm:py-7"
      style={{ backgroundImage: "url('/banner-bg.png')" }}
    >
      <div aria-hidden className="absolute inset-0 bg-black/45" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-heading wrap-anywhere text-xl leading-tight font-bold text-white sm:text-2xl">
            {isLoading ? (
              <span className="inline-block h-7 w-56 max-w-full animate-pulse rounded-md bg-white/20 align-middle" />
            ) : (
              <>
                {greetingFor()}
                {firstName ? `, ${firstName}` : ''} <span aria-hidden>👋</span>
              </>
            )}
          </h1>
          <p className="font-ui mt-2 max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
            {subtitle}
          </p>
        </div>

        <Button
          onClick={onAction}
          disabled={status === 'pending'}
          className="h-10 shrink-0 self-start rounded-full bg-[#0B0B0F] px-6 text-sm font-semibold text-white hover:bg-[#0B0B0F]/90 disabled:cursor-not-allowed disabled:opacity-60 lg:self-auto"
        >
          {cta}
        </Button>
      </div>
    </section>
  );
}
