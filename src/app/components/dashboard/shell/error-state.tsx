'use client';

import { Button } from '@/components/ui/button';
import { FeatureUnavailable } from '@/components/feature-gate';
import type { ApiError } from '@/lib/api-client';
import { isFeatureDisabledError } from '@/lib/feature-flags';

interface ErrorStateProps {
  /** What failed, in the user's terms. The raw server message is never shown. */
  title: string;
  error?: ApiError | null;
  onRetry: () => void;
}

export function ErrorState({ title, error, onRetry }: ErrorStateProps) {
  if (isFeatureDisabledError(error)) return <FeatureUnavailable />;

  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <p className="font-ui text-sm font-medium text-strong">{title}</p>
      <p className="font-ui text-xs text-body">
        Something went wrong on our end or with your connection. Please try again.
      </p>
      <Button type="button" variant="outline" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}
