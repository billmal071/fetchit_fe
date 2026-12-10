import { apiClient } from './api-client';
import { ApiSuccessResponse, User, UserRole } from '@/types/auth';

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

/** PATCH /users/me. `phone: null` clears it (the column is nullable; '' is rejected). */
export type UpdateMePayload = Partial<Pick<User, 'username' | 'avatar'>> & {
  phone?: string | null;
};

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

  /**
   * Get the currently authenticated user.
   * GET /api/v1/users/me
   */
  async getMe(): Promise<User> {
    const response = await apiClient.get<ApiSuccessResponse<User>>('/users/me', {
      auth: true,
    });
    return response.data;
  },

  /**
   * Update the currently authenticated user.
   * PATCH /api/v1/users/me
   */
  async updateMe(data: UpdateMePayload): Promise<User> {
    const response = await apiClient.patch<ApiSuccessResponse<User>>('/users/me', data, {
      auth: true,
    });
    return response.data;
  },
};
