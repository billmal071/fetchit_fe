import { apiClient } from './api-client';
import { toNumber } from './handyman-adapters';
import { assertValid } from './uploads';
import type { ApiSuccessResponse } from '@/types/auth';
import type {
  ApplyPayload,
  AssignedRequestParams,
  CompleteProfilePayload,
  HandymanApplication,
  HandymanDashboard,
  HandymanDocument,
  HandymanProfile,
  HandymanProfileCategoryRow,
  PaginatedResponse,
  PaginationParams,
  ServiceCategory,
  ServiceRequest,
  UpdateProfilePayload,
  UploadDocumentPayload,
} from '@/types/handyman';

/** Drops undefined entries and stringifies the rest for `URLSearchParams`. */
function toQuery(params: Record<string, string | number | undefined>): Record<string, string> {
  return Object.entries(params).reduce<Record<string, string>>((acc, [key, value]) => {
    if (value !== undefined && value !== '') acc[key] = String(value);
    return acc;
  }, {});
}

/**
 * `hourlyRate` is a Prisma Decimal, which the API serialises as a string
 * ("5000.00"). The profile form validates it as a number, so a profile loaded
 * straight from the API could never be saved. Coerce it on the way in.
 */
function normaliseProfile(profile: HandymanProfile): HandymanProfile {
  if (!profile) return profile;
  // The API returns `categories` as join rows ({ categoryId, category }), not
  // plain categories. Flatten them so the form gets real ids and names.
  const rows = (profile.categories ?? []) as Array<ServiceCategory | HandymanProfileCategoryRow>;
  const categories = rows
    .map((row) => ('category' in row && row.category ? row.category : (row as ServiceCategory)))
    .filter((category): category is ServiceCategory => Boolean(category?.id));
  // No join rows (a response carrying only `categoryIds`): keep those ids.
  const categoryIds = rows.length
    ? rows.map((row) => ('categoryId' in row ? row.categoryId : row.id)).filter(Boolean)
    : (profile.categoryIds ?? []);
  return { ...profile, hourlyRate: toNumber(profile.hourlyRate), categories, categoryIds };
}

/**
 * Every endpoint under the `Handyman` tag of the API, plus the public
 * service-categories lookup the profile form needs.
 *
 * All handyman routes are `bearer`-guarded, hence `auth: true` throughout.
 */
export const handymanService = {
  /* ---------------------------------------------------------------------- */
  /* Dashboard                                                               */
  /* ---------------------------------------------------------------------- */

  /** GET /api/v1/handyman/dashboard — stats block for the home screen. */
  async getDashboard(): Promise<HandymanDashboard> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanDashboard>>(
      '/handyman/dashboard',
      { auth: true }
    );
    const dashboard = response.data;
    return dashboard?.profile
      ? { ...dashboard, profile: normaliseProfile(dashboard.profile) }
      : dashboard;
  },

  /* ---------------------------------------------------------------------- */
  /* Profile                                                                 */
  /* ---------------------------------------------------------------------- */

  /** GET /api/v1/handyman/profile */
  async getProfile(): Promise<HandymanProfile> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile',
      { auth: true }
    );
    return normaliseProfile(response.data);
  },

  /**
   * PATCH /api/v1/handyman/profile — partial edit of an existing profile.
   * Use this for ordinary saves; `completeProfile` is the one-time transition.
   */
  async updateProfile(data: UpdateProfilePayload = {}): Promise<HandymanProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile',
      data,
      { auth: true }
    );
    return normaliseProfile(response.data);
  },

  /**
   * POST /api/v1/handyman/profile/complete — moves the profile to
   * PROFILE_COMPLETE. Requires bio, location, hourlyRate and categoryIds.
   */
  async completeProfile(data: CompleteProfilePayload): Promise<HandymanProfile> {
    const response = await apiClient.post<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile/complete',
      data,
      { auth: true }
    );
    return normaliseProfile(response.data);
  },

  /** GET /api/v1/service-categories — public, so no bearer token. */
  async getCategories(): Promise<ServiceCategory[]> {
    const response = await apiClient.get<ApiSuccessResponse<ServiceCategory[]>>(
      '/service-categories'
    );
    return response.data ?? [];
  },

  /* ---------------------------------------------------------------------- */
  /* Verification documents                                                  */
  /* ---------------------------------------------------------------------- */

  /**
   * POST /api/v1/handyman/documents/upload — sends the file itself as
   * multipart/form-data. The backend sniffs the real type from the bytes
   * (PDF, JPEG, PNG, WebP; 5 MB max) and generates the storage key, so this
   * replaces the old URL-based `POST /handyman/documents`, which accepted any
   * link the client sent.
   */
  async uploadDocument({ type, file }: UploadDocumentPayload): Promise<HandymanDocument> {
    assertValid(file);

    const body = new FormData();
    body.append('type', type);
    body.append('file', file);
    const response = await apiClient.post<ApiSuccessResponse<HandymanDocument>>(
      '/handyman/documents/upload',
      body,
      { auth: true }
    );
    return response.data;
  },

  /** GET /api/v1/handyman/documents */
  async getDocuments(): Promise<HandymanDocument[]> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanDocument[]>>(
      '/handyman/documents',
      { auth: true }
    );
    return response.data ?? [];
  },

  /** DELETE /api/v1/handyman/documents/{id} */
  async deleteDocument(id: string): Promise<void> {
    await apiClient.delete<ApiSuccessResponse<null>>(`/handyman/documents/${id}`, {
      auth: true,
    });
  },

  /**
   * POST /api/v1/handyman/documents/submit — hands the already-uploaded
   * documents to review. Takes no body; call `uploadDocument` for each file first.
   */
  async submitDocuments(): Promise<HandymanProfile> {
    const response = await apiClient.post<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/documents/submit',
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /* ---------------------------------------------------------------------- */
  /* Service requests                                                        */
  /* ---------------------------------------------------------------------- */

  /**
   * GET /api/v1/handyman/service-requests — jobs assigned to this handyman.
   * `filter` is server-side: 'ongoing' | 'completed'.
   */
  async getAssignedRequests(
    params: AssignedRequestParams = {}
  ): Promise<PaginatedResponse<ServiceRequest>> {
    return apiClient.get<PaginatedResponse<ServiceRequest>>('/handyman/service-requests', {
      auth: true,
      params: toQuery({
        page: params.page,
        limit: params.limit,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        filter: params.filter,
      }),
    });
  },

  /**
   * GET /api/v1/handyman/service-requests/browse — the open-job pool.
   * Verified handymen only; a 403 here means verification is still pending.
   */
  async browseRequests(
    params: PaginationParams = {}
  ): Promise<PaginatedResponse<ServiceRequest>> {
    return apiClient.get<PaginatedResponse<ServiceRequest>>(
      '/handyman/service-requests/browse',
      {
        auth: true,
        params: toQuery({
          page: params.page,
          limit: params.limit,
          sortBy: params.sortBy,
          sortOrder: params.sortOrder,
        }),
      }
    );
  },

  /**
   * POST /api/v1/handyman/service-requests/{id}/apply — this is what the
   * "Accept" pill triggers. The customer still has to accept the application.
   */
  async applyToRequest(id: string, data: ApplyPayload = {}): Promise<HandymanApplication> {
    const response = await apiClient.post<ApiSuccessResponse<HandymanApplication>>(
      `/handyman/service-requests/${id}/apply`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /** GET /api/v1/handyman/applications — every application this handyman filed. */
  async getApplications(): Promise<HandymanApplication[]> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanApplication[]>>(
      '/handyman/applications',
      { auth: true }
    );
    return response.data ?? [];
  },

  /** PATCH /api/v1/handyman/service-requests/{id}/start */
  async startRequest(id: string): Promise<ServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<ServiceRequest>>(
      `/handyman/service-requests/${id}/start`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /**
   * PATCH /api/v1/handyman/service-requests/{id}/complete — IN_PROGRESS →
   * AWAITING_CONFIRMATION. The customer then confirms to close the job.
   */
  async completeRequest(id: string): Promise<ServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<ServiceRequest>>(
      `/handyman/service-requests/${id}/complete`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /**
   * PATCH /api/v1/handyman/service-requests/{id}/cancel — backs out of an
   * ASSIGNED job before it starts; the request returns to OPEN.
   */
  async cancelAssignedRequest(id: string): Promise<ServiceRequest> {
    const response = await apiClient.patch<ApiSuccessResponse<ServiceRequest>>(
      `/handyman/service-requests/${id}/cancel`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** DELETE /api/v1/handyman/applications/{id} — withdraws a PENDING application. */
  async withdrawApplication(applicationId: string): Promise<HandymanApplication> {
    const response = await apiClient.delete<ApiSuccessResponse<HandymanApplication>>(
      `/handyman/applications/${applicationId}`,
      { auth: true }
    );
    return response.data;
  },
};
