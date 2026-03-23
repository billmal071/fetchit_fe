import { apiClient } from './api-client';
import { ApiSuccessResponse, UserRole } from '@/types/auth';

export { UserRole };

interface OnboardResponse {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: string;
  avatar: string;
  phone: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export const userService = {
  /**
   * Assign a role to the currently authenticated user.
   * Must be called using a valid access token.
   * POST /api/v1/users/onboard
   */
  async onboard(role: UserRole): Promise<OnboardResponse> {
    const response = await apiClient.post<ApiSuccessResponse<OnboardResponse>>(
      '/users/onboard',
      { role },
      { auth: true }
    );
    return response.data;
  },
};
