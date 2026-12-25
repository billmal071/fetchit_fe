/**
 * Admin side of handyman verification — the `/admin/handyman-verification`
 * routes in fetchit_be's `AdminVerificationController`.
 *
 * The list returns bare profiles with `user`; the review endpoint adds
 * `documents` and `categories`, where each category arrives wrapped in its
 * join row (`{ category: {...} }`). `lib/admin.ts` flattens that.
 */
import type {
  DocumentStatus,
  HandymanDocument,
  HandymanProfile,
  PaginationParams,
  ServiceCategory,
} from './handyman';
import type { AvailabilitySlot, ShopperAccountState, ShopperProfile } from './shopper';

export interface AdminHandymanDocument extends HandymanDocument {
  reviewedAt?: string | null;
  reviewedById?: string | null;
}

export interface AdminHandymanProfile extends Omit<HandymanProfile, 'categories'> {
  categories?: ServiceCategory[];
  documents?: AdminHandymanDocument[];
}

export type PendingHandymenParams = Pick<PaginationParams, 'page' | 'limit'>;

/**
 * The profile `updatedAt` the reviewer loaded from the review GET. Required on every
 * decision: the API answers 409 when the profile changed since (resubmitted, edited,
 * or decided by another admin).
 */
export interface ReviewedVersion {
  reviewedUpdatedAt: string;
}

/** PATCH /admin/handyman-verification/:id/approve */
export type ApproveHandymanPayload = ReviewedVersion;

/** PATCH /admin/handyman-verification/:id/reject */
export interface RejectHandymanPayload extends ReviewedVersion {
  reason: string;
}

/** PATCH /admin/handyman-verification/:id/documents/:docId/review */
export interface ReviewDocumentPayload extends ReviewedVersion {
  status: Extract<DocumentStatus, 'APPROVED' | 'REJECTED'>;
  /** Required by the UI when rejecting; the API stores it for the handyman. */
  rejectionReason?: string;
}

/* -------------------------------------------------------------------------- */
/* Shopper verification — `/admin/shopper-verification`                       */
/* -------------------------------------------------------------------------- */

export interface AdminShopperUser {
  id: string;
  username: string;
  email: string;
  phone?: string;
}

/** A shopper profile as an admin reviews it: the profile plus who applied. */
export interface AdminShopperApplication extends ShopperProfile {
  user: AdminShopperUser;
  availability: AvailabilitySlot[];
  /** Version stamp of the application; null/missing means it can't be decided. */
  submittedAt?: string | null;
  reviewedAt?: string;
  reviewedById?: string;
}

export interface ShopperApplicationsParams extends Pick<PaginationParams, 'page' | 'limit'> {
  /** Omitted = the API default, VERIFICATION_PENDING. */
  state?: ShopperAccountState;
}

/**
 * PATCH /admin/shopper-verification/:id/approve — `submittedAt` is the version of the
 * application the reviewer loaded; the API answers 409 if it was resubmitted since.
 */
export interface ApproveShopperPayload {
  /** ISO date-time, copied from the loaded application's `submittedAt`. */
  submittedAt: string;
}

/** PATCH /admin/shopper-verification/:id/reject — reason is required, max 1000. */
export interface RejectShopperPayload {
  reason: string;
  /** ISO date-time, copied from the loaded application's `submittedAt`. */
  submittedAt: string;
}
