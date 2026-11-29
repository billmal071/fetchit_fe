import type { UserRole } from '@/types/auth';

/** The flags the backend knows about (`GET /feature-flags`). */
export const FEATURE_FLAG_KEYS = {
  SHOPPER_MARKETPLACE: 'shopper_marketplace',
  SHOPPER_ORDERS: 'shopper_orders',
  HANDYMAN_APPLICATION_FLOWS: 'handyman_application_flows',
} as const;

export type FeatureFlagKey = (typeof FEATURE_FLAG_KEYS)[keyof typeof FEATURE_FLAG_KEYS];

/** `GET /feature-flags`: every flag evaluated for the caller's role. */
export interface FeatureFlagsResponse {
  flags: Record<FeatureFlagKey, boolean>;
}

/** One row of `GET /admin/feature-flags`. */
export interface AdminFeatureFlag {
  key: string;
  description: string;
  enabled: boolean;
  /** Empty means everyone. */
  allowedRoles: UserRole[];
  updatedAt: string;
  updatedBy: { id: string; username: string } | null;
}

/** `PATCH /admin/feature-flags/:key`: at least one field, only what changed. */
export interface UpdateFeatureFlagRequest {
  enabled?: boolean;
  allowedRoles?: UserRole[];
}
