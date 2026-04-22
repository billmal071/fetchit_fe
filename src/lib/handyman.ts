import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';

export const handymanService = {
  /**
   * Get the current handyman profile.
   * GET /api/v1/handyman/profile
   */
  async getProfile(): Promise<any> {
    const response = await apiClient.get<ApiSuccessResponse<any>>(
      '/handyman/profile',
      { auth: true }
    );
    return response.data;
  },

  /**
   * Create or update the handyman profile.
   * PATCH /api/v1/handyman/profile
   */
  async updateProfile(data: Record<string, any> = {}): Promise<any> {
    const response = await apiClient.patch<ApiSuccessResponse<any>>(
      '/handyman/profile',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Mark the handyman profile as complete (final submission step).
   * POST /api/v1/handyman/profile/complete
   */
  async completeProfile(data: Record<string, any> = {}): Promise<any> {
    const response = await apiClient.post<ApiSuccessResponse<any>>(
      '/handyman/profile/complete',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Submit documents for handyman verification.
   * POST /api/v1/handyman/documents/submit
   */
  async submitDocuments(data?: FormData | any): Promise<any> {
    const response = await apiClient.post<ApiSuccessResponse<any>>(
      '/handyman/documents/submit',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * Get all service categories.
   * GET /api/v1/service-categories
   */
  async getCategories(): Promise<any> {
    const response = await apiClient.get<ApiSuccessResponse<any>>(
      '/service-categories'
    );
    return response.data;
  },
};
