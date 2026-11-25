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
  /** Created by the backend seed only; never offered on the role picker. */
  ADMIN = 'ADMIN',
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
  /**
   * Set by `POST /users/onboard`. The column exists in the API's database but
   * `UserResponseDto` doesn't expose it yet; when it does, it becomes the
   * definitive "has picked a role" signal (see lib/onboarding.ts).
   */
  onboardedAt?: string | null;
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

/** One entry of the `details` array the backend returns for validation failures. */
export interface ApiValidationError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  error: string;
  statusCode: number;
  timestamp: string;
  path: string;
  /** Machine-readable backend reason, e.g. `AUTH_ACCOUNT_SUSPENDED` or `INVALID_VERIFICATION_TRANSITION`. */
  code?: string;
  /** Field-level validation errors, or an arbitrary detail object. */
  details?: ApiValidationError[] | Record<string, unknown>;
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export type LoginResponse = ApiResponse<AuthResponseData>;
export type RegisterResponse = ApiResponse<AuthResponseData>;

/** `POST /auth/refresh` — same nesting as the login and register responses. */
export interface RefreshTokenResponse {
  tokens: Tokens;
}

export type RefreshResponse = ApiResponse<RefreshTokenResponse>;

