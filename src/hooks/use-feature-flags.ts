'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminFeatureFlagService, featureFlagService } from '@/lib/feature-flags';
import type { ApiError } from '@/lib/api-client';
import type {
  AdminFeatureFlag,
  FeatureFlagKey,
  UpdateFeatureFlagRequest,
} from '@/types/feature-flags';

export const featureFlagKeys = {
  mine: ['feature-flags'] as const,
  admin: ['admin', 'feature-flags'] as const,
};

/** The caller's flags. The server caches ~10 s, so 30 s here is plenty. */
export function useFeatureFlags() {
  return useQuery<Record<FeatureFlagKey, boolean>, ApiError>({
    queryKey: featureFlagKeys.mine,
    queryFn: () => featureFlagService.get(),
    staleTime: 30 * 1000,
    refetchOnWindowFocus: true,
    // An HTTP error won't fix itself on retry; only a network failure is retried.
    retry: (count, error) => !error?.statusCode && count < 2,
  });
}

/**
 * Fail-open: true while loading, on error, or for an unknown key. The server is the
 * real gate (404 FEATURE_DISABLED); this only decides what to show.
 */
export function useFeatureEnabled(key: FeatureFlagKey): boolean {
  const { data } = useFeatureFlags();
  return data?.[key] !== false;
}

export function useAdminFeatureFlags() {
  return useQuery<AdminFeatureFlag[], ApiError>({
    queryKey: featureFlagKeys.admin,
    queryFn: () => adminFeatureFlagService.list(),
    retry: (count, error) => !error?.statusCode && count < 2,
  });
}

export function useUpdateFeatureFlag() {
  const queryClient = useQueryClient();
  return useMutation<
    AdminFeatureFlag,
    ApiError,
    { key: string; payload: UpdateFeatureFlagRequest }
  >({
    mutationFn: ({ key, payload }) => adminFeatureFlagService.update(key, payload),
    onSuccess: (flag) => {
      queryClient.setQueryData<AdminFeatureFlag[]>(featureFlagKeys.admin, (rows) =>
        rows?.map((row) => (row.key === flag.key ? flag : row))
      );
      queryClient.invalidateQueries({ queryKey: featureFlagKeys.admin });
      // The admin's own menus follow the flags too.
      queryClient.invalidateQueries({ queryKey: featureFlagKeys.mine });
      toast.success('Feature flag updated');
    },
  });
}
