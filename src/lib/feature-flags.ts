import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type {
  AdminFeatureFlag,
  FeatureFlagKey,
  FeatureFlagsResponse,
  UpdateFeatureFlagRequest,
} from '@/types/feature-flags';

/** A gated route that is switched off answers 404 with this code. */
export const FEATURE_DISABLED_CODE = 'FEATURE_DISABLED';
export const FEATURE_DISABLED_MESSAGE = 'This feature is not available yet';

/** True for the 404 FEATURE_DISABLED a gated endpoint answers while its flag is off. */
export function isFeatureDisabledError(error: unknown): boolean {
  const { statusCode, code } = (error ?? {}) as { statusCode?: number; code?: string };
  return statusCode === 404 && code === FEATURE_DISABLED_CODE;
}

/** `/feature-flags`: any signed-in user; evaluated for the caller's role (the server caches ~10 s). */
export const featureFlagService = {
  async get(): Promise<Record<FeatureFlagKey, boolean>> {
    const response = await apiClient.get<ApiSuccessResponse<FeatureFlagsResponse>>(
      '/feature-flags',
      { auth: true }
    );
    return response.data.flags;
  },
};

/** `/admin/feature-flags`: ADMIN only (403 otherwise). */
export const adminFeatureFlagService = {
  async list(): Promise<AdminFeatureFlag[]> {
    const response = await apiClient.get<ApiSuccessResponse<AdminFeatureFlag[]>>(
      '/admin/feature-flags',
      { auth: true }
    );
    return response.data;
  },

  /** PATCH only the changed fields; 400/422 on bad input, an edit that changes nothing is a no-op 200. */
  async update(key: string, payload: UpdateFeatureFlagRequest): Promise<AdminFeatureFlag> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminFeatureFlag>>(
      `/admin/feature-flags/${encodeURIComponent(key)}`,
      payload,
      { auth: true }
    );
    return response.data;
  },
};
