import { apiClient } from './api-client';
import { env } from '@/config/env';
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

  /**
   * POST /auth/forgot-password — emails a reset link to
   * `/auth/reset-password?token=…`. The API answers the same way whether or not
   * the email exists, so callers should always show "check your email".
   */
  async forgotPassword(email: string): Promise<void> {
    await apiClient.post<ApiSuccessResponse<void>>(
      '/auth/forgot-password',
      { email },
      { auth: false }
    );
  },

  /** POST /auth/reset-password — `token` comes from the emailed link. */
  async resetPassword(data: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<void> {
    await apiClient.post<ApiSuccessResponse<void>>('/auth/reset-password', data, {
      auth: false,
    });
  },

  /**
   * GET /auth/google is a browser redirect, not an XHR: the API sends the user
   * to Google and back to `/auth/oauth-callback#accessToken=…&refreshToken=…`
   * (or `/auth/oauth-error?error=…`).
   */
  googleSignInUrl(): string {
    return `${env.NEXT_PUBLIC_API_URL}/auth/google`;
  },

  async logout(): Promise<void> {
    await apiClient.post<ApiSuccessResponse<void>>(
      '/auth/logout',
      {},
      { auth: true }
    );
    // Client-side cleanup like removing tokens happens in the component or a global auth store
  },
};

