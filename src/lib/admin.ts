import { apiClient } from './api-client';
import { toNumber } from './handyman-adapters';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse, ServiceCategory } from '@/types/handyman';
import type {
  AdminHandymanDocument,
  AdminShopperApplication,
  ApproveShopperPayload,
  RejectShopperPayload,
  ShopperApplicationsParams,
  AdminHandymanProfile,
  PendingHandymenParams,
  RejectHandymanPayload,
  ReviewDocumentPayload,
} from '@/types/admin';

const BASE = '/admin/handyman-verification';

/**
 * Prisma returns categories as join rows (`{ category: {...} }`) and the
 * hourly rate as a Decimal string; the UI wants plain categories and a number.
 */
function normaliseProfile(profile: AdminHandymanProfile): AdminHandymanProfile {
  if (!profile) return profile;
  const categories = (
    profile.categories as unknown as
      | Array<ServiceCategory | { category?: ServiceCategory }>
      | undefined
  )
    ?.map((entry) =>
      'category' in entry && entry.category ? entry.category : (entry as ServiceCategory)
    )
    .filter((category): category is ServiceCategory => Boolean(category?.id));
  return { ...profile, categories, hourlyRate: toNumber(profile.hourlyRate) };
}

/** Every endpoint under the `Admin - Handyman Verification` tag. ADMIN only. */
export const adminService = {
  /** GET — profiles in `status` (default DOCUMENTS_SUBMITTED), newest first. */
  async getPendingHandymen(
    params: PendingHandymenParams = {}
  ): Promise<PaginatedResponse<AdminHandymanProfile>> {
    const query: Record<string, string> = {};
    if (params.page) query.page = String(params.page);
    if (params.limit) query.limit = String(params.limit);
    if (params.status) query.status = params.status;
    const response = await apiClient.get<PaginatedResponse<AdminHandymanProfile>>(BASE, {
      auth: true,
      params: query,
    });
    return { ...response, data: (response.data ?? []).map(normaliseProfile) };
  },

  /** GET /:id — the full profile with documents and categories. */
  async getHandymanForReview(profileId: string): Promise<AdminHandymanProfile> {
    const response = await apiClient.get<ApiSuccessResponse<AdminHandymanProfile>>(
      `${BASE}/${profileId}`,
      { auth: true }
    );
    return normaliseProfile(response.data);
  },

  /** PATCH /:id/approve — DOCUMENTS_SUBMITTED → VERIFIED, emails the handyman. */
  async approveHandyman(profileId: string): Promise<AdminHandymanProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminHandymanProfile>>(
      `${BASE}/${profileId}/approve`,
      {},
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /:id/reject — DOCUMENTS_SUBMITTED → REJECTED; the handyman can resubmit. */
  async rejectHandyman(
    profileId: string,
    payload: RejectHandymanPayload
  ): Promise<AdminHandymanProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminHandymanProfile>>(
      `${BASE}/${profileId}/reject`,
      payload,
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /:id/documents/:docId/review — marks one document APPROVED or REJECTED. */
  async reviewDocument(
    profileId: string,
    documentId: string,
    payload: ReviewDocumentPayload
  ): Promise<AdminHandymanDocument> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminHandymanDocument>>(
      `${BASE}/${profileId}/documents/${documentId}/review`,
      payload,
      { auth: true }
    );
    return response.data;
  },
};

const SHOPPER_BASE = '/admin/shopper-verification';

/** Every endpoint under the `Admin - Shopper Verification` tag. ADMIN only. */
export const adminShopperService = {
  /** GET — applications in `state` (default VERIFICATION_PENDING), oldest first. */
  async list(
    params: ShopperApplicationsParams = {}
  ): Promise<PaginatedResponse<AdminShopperApplication>> {
    const query: Record<string, string> = {};
    if (params.state) query.state = params.state;
    if (params.page) query.page = String(params.page);
    if (params.limit) query.limit = String(params.limit);
    const response = await apiClient.get<PaginatedResponse<AdminShopperApplication>>(SHOPPER_BASE, {
      auth: true,
      params: query,
    });
    return { ...response, data: response.data ?? [] };
  },

  /** GET /:id — the profile plus the applicant's contact details. */
  async get(id: string): Promise<AdminShopperApplication> {
    const response = await apiClient.get<ApiSuccessResponse<AdminShopperApplication>>(
      `${SHOPPER_BASE}/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /:id/approve — VERIFICATION_PENDING → APPROVED. 409 if resubmitted since `submittedAt`. */
  async approve(id: string, payload: ApproveShopperPayload): Promise<AdminShopperApplication> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminShopperApplication>>(
      `${SHOPPER_BASE}/${id}/approve`,
      payload,
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /:id/reject — VERIFICATION_PENDING → VERIFICATION_REQUIRES_UPDATE; the shopper can resubmit. 409 if resubmitted since `submittedAt`. */
  async reject(id: string, payload: RejectShopperPayload): Promise<AdminShopperApplication> {
    const response = await apiClient.patch<ApiSuccessResponse<AdminShopperApplication>>(
      `${SHOPPER_BASE}/${id}/reject`,
      payload,
      { auth: true }
    );
    return response.data;
  },
};
