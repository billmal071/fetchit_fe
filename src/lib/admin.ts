import { apiClient } from './api-client';
import { toNumber } from './handyman-adapters';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse, ServiceCategory } from '@/types/handyman';
import type {
  AdminHandymanDocument,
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
  const categories = (profile.categories as unknown as Array<ServiceCategory | { category?: ServiceCategory }> | undefined)
    ?.map((entry) => ('category' in entry && entry.category ? entry.category : (entry as ServiceCategory)))
    .filter((category): category is ServiceCategory => Boolean(category?.id));
  return { ...profile, categories, hourlyRate: toNumber(profile.hourlyRate) };
}

/** Every endpoint under the `Admin - Handyman Verification` tag. ADMIN only. */
export const adminService = {
  /** GET — profiles in DOCUMENTS_SUBMITTED, newest first. */
  async getPendingHandymen(
    params: PendingHandymenParams = {}
  ): Promise<PaginatedResponse<AdminHandymanProfile>> {
    const query: Record<string, string> = {};
    if (params.page) query.page = String(params.page);
    if (params.limit) query.limit = String(params.limit);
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
  async rejectHandyman(profileId: string, payload: RejectHandymanPayload): Promise<AdminHandymanProfile> {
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
