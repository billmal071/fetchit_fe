import { apiClient } from './api-client';
import type {
  LoginRequest,
  RegisterRequest,
  ApiSuccessResponse,
  AuthResponseData,
  OtpRequest,
  VerifyEmailRequest,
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

  async otp(userData: OtpRequest): Promise<AuthResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/send-verification',
      userData,
      { auth: false }
    );
    return response.data;
  },

  async verifyEmail(data: VerifyEmailRequest): Promise<AuthResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
      '/auth/verify-email',
      data,
      { auth: false }
    );
    return response.data;
  },
};

