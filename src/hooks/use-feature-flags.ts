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
 * The flags to act on, or undefined while loading and after a failed fetch. TanStack keeps the
 * last data next to an error, so a cached `false` would keep hiding a feature after a failed
 * refetch; reading `isError` first makes an error mean "unknown", which fails open.
 */
export function useFlagValues(): Record<FeatureFlagKey, boolean> | undefined {
  const { data, isError } = useFeatureFlags();
  return isError ? undefined : data;
}

/**
 * Fail-open: true while loading, on error, or for an unknown key. The server is the
 * real gate (404 FEATURE_DISABLED); this only decides what to show.
 */
export function useFeatureEnabled(key: FeatureFlagKey): boolean {
  return useFlagValues()?.[key] !== false;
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
