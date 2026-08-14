export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
  phone: string;
}

export interface OtpRequest {
  email: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  HANDYMAN = 'HANDYMAN',
  PERSONAL_SHOPPER = 'PERSONAL_SHOPPER',
}

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  avatar: string;
  phone: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponseData {
  user: User;
  tokens: Tokens;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: string;
  statusCode: number;
  timestamp: string;
  path: string;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export type LoginResponse = ApiResponse<AuthResponseData>;
export type RegisterResponse = ApiResponse<AuthResponseData>;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * `POST /auth/refresh` historically returned the token pair flat, while
 * `POST /auth/login` nested it under `tokens`. The backend is being aligned on
 * the nested shape, so both are accepted until that rollout completes.
 */
export type RefreshTokenResponse = Partial<Tokens> & { tokens?: Tokens };

export type RefreshResponse = ApiResponse<RefreshTokenResponse>;

