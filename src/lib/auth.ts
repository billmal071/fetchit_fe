import { apiClient } from './api-client';
import type {
  LoginRequest,
  RegisterRequest,
  ApiSuccessResponse,
  AuthResponseData,
} from '@/types/auth';

export const authService = {
  async login(credentials: LoginRequest): Promise<AuthResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/login',
      credentials,
      { auth: false }
    );
    return response.data;
  },

  async register(userData: RegisterRequest): Promise<AuthResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/register',
      userData,
      { auth: false }
    );
    return response.data;
  },
};

