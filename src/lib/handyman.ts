import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type {
  CompleteProfilePayload,
  DocumentType,
  HandymanDocument,
  HandymanProfile,
  ServiceCategory,
  UpdateProfilePayload,
} from '@/types/handyman';

/** Matches the backend's `FileValidator` limit on `POST /handyman/documents/upload`. */
export const MAX_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024;

export const handymanService = {
  /**
   * Get the current handyman profile.
   * GET /api/v1/handyman/profile
   */
  async getProfile(): Promise<HandymanProfile> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile',
      { auth: true }
    );
    return response.data;
  },

  /**
   * Update an existing handyman profile without changing its verification status.
   * PATCH /api/v1/handyman/profile
   *
   * Use this for edits after onboarding — `completeProfile` only accepts an
   * UNVERIFIED profile and rejects everything else with
   * `INVALID_VERIFICATION_TRANSITION`.
   */
  async updateProfile(data: UpdateProfilePayload = {}): Promise<HandymanProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Verification step 1: fill in the profile and move UNVERIFIED -> PROFILE_COMPLETE.
   * POST /api/v1/handyman/profile/complete
   */
  async completeProfile(data: CompleteProfilePayload): Promise<HandymanProfile> {
    const response = await apiClient.post<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/profile/complete',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Verification step 2: upload one verification document.
   * POST /api/v1/handyman/documents/upload
   *
   * Sends `multipart/form-data`; `apiClient` deliberately omits the JSON
   * Content-Type for FormData so the browser sets the multipart boundary itself.
   * At least one document must exist before `submitDocuments` will succeed.
   */
  async uploadDocument(file: File, type: DocumentType): Promise<HandymanDocument> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    const response = await apiClient.post<ApiSuccessResponse<HandymanDocument>>(
      '/handyman/documents/upload',
      formData,
      { auth: true }
    );
    return response.data;
  },

  /**
   * List the verification documents already uploaded.
   * GET /api/v1/handyman/documents
   */
  async getDocuments(): Promise<HandymanDocument[]> {
    const response = await apiClient.get<ApiSuccessResponse<HandymanDocument[]>>(
      '/handyman/documents',
      { auth: true }
    );
    return response.data;
  },

  /**
   * Verification step 3: submit the uploaded documents for review, moving
   * PROFILE_COMPLETE (or REJECTED) -> DOCUMENTS_SUBMITTED. Takes no body.
   * POST /api/v1/handyman/documents/submit
   */
  async submitDocuments(): Promise<HandymanProfile> {
    const response = await apiClient.post<ApiSuccessResponse<HandymanProfile>>(
      '/handyman/documents/submit',
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Get all active service categories.
   * GET /api/v1/service-categories
   */
  async getCategories(): Promise<ServiceCategory[]> {
    const response = await apiClient.get<ApiSuccessResponse<ServiceCategory[]>>(
      '/service-categories'
    );
    return response.data;
  },
};
