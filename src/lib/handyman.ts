import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth'; // Using common response type

export const handymanService = {
  /**
   * Submit documents for handyman verification.
   * If the API expects an empty body as per curl `-d ''`, we can pass undefined or empty object.
   * Right now it accepts `FormData` collected from the onboarding flow.
   */
  async submitDocuments(data?: FormData | any): Promise<any> {
    const response = await apiClient.post<ApiSuccessResponse<any>>(
      '/handyman/documents/submit',
      data,
      { auth: true }
    );
    return response.data;
  },
};
