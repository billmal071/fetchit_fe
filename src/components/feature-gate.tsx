'use client';

import type { ReactNode } from 'react';
import { useFeatureEnabled } from '@/hooks/use-feature-flags';
import { FEATURE_DISABLED_MESSAGE } from '@/lib/feature-flags';
import type { FeatureFlagKey } from '@/types/feature-flags';

/** The friendly state for a gated feature that is switched off. */
export function FeatureUnavailable({ message = FEATURE_DISABLED_MESSAGE }: { message?: string }) {
  return (
    <div
      role="status"
      className="flex min-h-[30vh] flex-col items-center justify-center gap-1 px-4 text-center"
    >
      <p className="font-heading text-strong text-base font-bold">{message}</p>
      <p className="font-ui text-subtle text-sm">Check back soon.</p>
    </div>
  );
}

interface FeatureGateProps {
  flag: FeatureFlagKey;
  /** Shown while the flag is off; nothing by default (menu entries), `<FeatureUnavailable />` for pages. */
  fallback?: ReactNode;
  children: ReactNode;
}

/** Renders children unless the flag is explicitly off. Fails open while loading or on error. */
export function FeatureGate({ flag, fallback = null, children }: FeatureGateProps) {
  return useFeatureEnabled(flag) ? <>{children}</> : <>{fallback}</>;
}
