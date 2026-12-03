'use client';

import type { ReactNode } from 'react';
import { EmptyState } from '@/app/components/dashboard/handymen/empty-state';
import { FeatureUnavailable } from '@/components/feature-gate';
import type { ApiError } from '@/lib/api-client';
import { isFeatureDisabledError } from '@/lib/feature-flags';

interface QueryStateProps {
  isLoading: boolean;
  isError?: boolean;
  error?: ApiError | null;
  /** True when the request succeeded but returned nothing. */
  isEmpty?: boolean;
  emptyMessage?: string;
  onRetry?: () => void;
  /** How many skeleton rows to draw while loading. */
  skeletonRows?: number;
  skeletonHeight?: string;
  children: ReactNode;
}

/**
 * Loading / error / empty gate shared by every shopper screen.
 *
 * The shopper endpoints do not exist yet, so in practice this currently renders
 * the error branch everywhere — which is the honest state of the integration.
 * A 404 gets its own copy so it reads as "not built yet" rather than a fault.
 */
export function QueryState({
  isLoading,
  isError,
  error,
  isEmpty,
  emptyMessage = 'Nothing here yet',
  onRetry,
  skeletonRows = 3,
  skeletonHeight = 'h-[104px]',
  children,
}: QueryStateProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        {Array.from({ length: skeletonRows }).map((_, index) => (
          <div
            key={index}
            className={`${skeletonHeight} border-hairline bg-surface-muted/60 animate-pulse rounded-xl border`}
          />
        ))}
      </div>
    );
  }

  if (isError && isFeatureDisabledError(error)) {
    return <FeatureUnavailable />;
  }

  if (isError) {
    const notBuilt = error?.statusCode === 404;
    return (
      <div className="flex min-h-[30vh] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="font-ui text-destructive text-sm">
          {notBuilt
            ? 'This endpoint isn’t available on the API yet.'
            : (error?.message ?? 'Something went wrong loading this.')}
        </p>
        {notBuilt && (
          <p className="font-ui text-subtle max-w-md text-xs">
            The screen is wired and typed — see docs/personal-shopper-backend.md for the contract it
            expects.
          </p>
        )}
        {onRetry && !notBuilt && (
          <button
            type="button"
            onClick={onRetry}
            className="font-ui text-brand text-sm font-medium underline underline-offset-4"
          >
            Try again
          </button>
        )}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center">
        <EmptyState message={emptyMessage} />
      </div>
    );
  }

  return <>{children}</>;
}
