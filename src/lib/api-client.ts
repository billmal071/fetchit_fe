import { env } from '@/config/env';
import { endPushSession } from '@/lib/push-session';
import { purgeLegacyDrafts } from '@/lib/onboarding-draft';
import {
  noteOwnSessionRefresh,
  noteOwnSessionWrite,
  reportSessionChanged,
  type StoredSession,
} from '@/lib/session-watch';
import type {
  ApiErrorResponse,
  ApiSuccessResponse,
  ApiValidationError,
  RefreshTokenResponse,
} from '@/types/auth';

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestConfig extends Omit<RequestInit, 'method' | 'body'> {
  params?: Record<string, string>;
  auth?: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public error?: string,
    public path?: string,
    /** Machine-readable backend reason, e.g. `AUTH_ACCOUNT_SUSPENDED` or `INVALID_VERIFICATION_TRANSITION`. */
    public code?: string,
    /** Field-level validation errors, or an arbitrary detail object. */
    public details?: ApiValidationError[] | Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /**
   * A message safe to show a user: the backend message plus, when the failure was
   * a validation error, the specific fields that were rejected.
   */
  get displayMessage(): string {
    // The backend sends validation failures either as a list of field errors or, for a
    // ValidationException, as { errors: [{ message, ... }] } (the reason is only in there).
    const list = Array.isArray(this.details)
      ? this.details
      : Array.isArray((this.details as { errors?: unknown } | undefined)?.errors)
        ? (this.details as { errors: ApiValidationError[] }).errors
        : [];
    const fieldErrors = list.map((detail) => detail?.message).filter(Boolean);

    return fieldErrors.length > 0 ? `${this.message}: ${fieldErrors.join(', ')}` : this.message;
  }
}

/** Login, refresh and Google sign-in all refuse a suspended or deactivated account with this. */
export const ACCOUNT_SUSPENDED_CODE = 'AUTH_ACCOUNT_SUSPENDED';

/** 409 on the shopping-config PATCH: it changed after the form was loaded, and the edit was not applied. */
export const SHOPPING_CONFIG_STALE_CODE = 'SHOPPING_CONFIG_STALE';

/** A 401 was not retried because the session now belongs to a different account. */
export const SESSION_CHANGED_CODE = 'SESSION_CHANGED';

/**
 * Thrown instead of replaying a request after a 401 when the signed-in account
 * changed while it was in flight. The request was not sent a second time, so
 * nothing was applied to (or read for) the account that is signed in now.
 */
export class SessionChangedError extends ApiError {
  constructor(path?: string) {
    super(
      'You signed in to a different account before this finished, so it was not sent. Please try again.',
      401,
      'Session Changed',
      path,
      SESSION_CHANGED_CODE
    );
    this.name = 'SessionChangedError';
  }
}

/**
 * True for ApiClient's local refusal to replay a request after the session
 * changed account. It carries status 401 but is not a server denial: nothing
 * was decided about the account that is signed in now. Callers discard the
 * result and re-verify the current account; they never purge, mask or sign out
 * on it.
 */
export const isSessionChangedError = (error: unknown): boolean =>
  error instanceof SessionChangedError ||
  (error as { code?: unknown } | null | undefined)?.code === SESSION_CHANGED_CODE;

/** The refusal itself, reported to the tab-level session watch as it is raised. */
const sessionChanged = (endpoint: string): SessionChangedError => {
  reportSessionChanged();
  return new SessionChangedError(endpoint);
};

/**
 * A token refresh whose credentials were replaced in storage (another sign-in,
 * here or in another tab) before its response arrived. Its result was dropped
 * and storage was left alone. Never leaves this module.
 */
class RefreshSupersededError extends Error {
  constructor() {
    super('Token refresh superseded');
    this.name = 'RefreshSupersededError';
  }
}

const TOKEN_KEYS = {
  ACCESS_TOKEN: 'accessToken',
  REFRESH_TOKEN: 'refreshToken',
} as const;

/** True for a `storage` event key that can change the stored session (`null` is `localStorage.clear()`). */
export const isSessionStorageKey = (key: string | null): boolean =>
  key === null || key === TOKEN_KEYS.ACCESS_TOKEN || key === TOKEN_KEYS.REFRESH_TOKEN;

/**
 * A bad write can leave the literal string "undefined" in storage, which is
 * truthy and gets sent as `Bearer undefined`. Treat those as absent.
 */
const readToken = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  const value = localStorage.getItem(key);
  if (!value || value === 'undefined' || value === 'null') return null;
  return value;
};

const getAccessToken = (): string | null => readToken(TOKEN_KEYS.ACCESS_TOKEN);

const getRefreshToken = (): string | null => readToken(TOKEN_KEYS.REFRESH_TOKEN);

/** Seconds until a JWT expires, or null when it carries no readable `exp`. */
const secondsUntilExpiry = (token: string): number | null => {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { exp } = JSON.parse(json) as { exp?: number };
    if (typeof exp !== 'number') return null;
    return Math.max(0, exp - Math.floor(Date.now() / 1000));
  } catch {
    return null;
  }
};

/** `sub` of a JWT, or null when it has no readable one. */
const tokenSubject = (token: string | null): string | null => {
  if (!token) return null;
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as {
      sub?: unknown;
    };
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
};

/**
 * Id (`sub`) of the account the stored access token belongs to, or null when
 * there is no readable token. Read from the token, not from a cached query, so
 * it is available while /users/me is still pending or has failed.
 */
export const getSessionUserId = (): string | null => tokenSubject(getAccessToken());

/**
 * What is stored right now, for the tab-level session watch. The refresh
 * token's `sub` stands in when the access token is missing or names nobody.
 */
export const readStoredSession = (): StoredSession => {
  const accessToken = getAccessToken();
  const refreshToken = getRefreshToken();
  return {
    present: accessToken !== null || refreshToken !== null,
    userId: tokenSubject(accessToken) ?? tokenSubject(refreshToken),
  };
};

/**
 * The proxy guards routes off an `accessToken` cookie while requests
 * authenticate from localStorage, so both have to move together — otherwise a
 * stale cookie waves you into a dashboard whose every call 401s. The cookie
 * expires with the JWT rather than on a fixed timer, so it can't outlive it.
 */
const writeCookie = (accessToken: string): void => {
  if (typeof document === 'undefined') return;
  const ttl = secondsUntilExpiry(accessToken);
  const maxAge = ttl === null ? '' : `; max-age=${ttl}`;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${TOKEN_KEYS.ACCESS_TOKEN}=${accessToken}; path=/; SameSite=Lax${maxAge}${secure}`;
};

const clearCookie = (): void => {
  if (typeof document === 'undefined') return;
  document.cookie = `${TOKEN_KEYS.ACCESS_TOKEN}=; path=/; max-age=0; SameSite=Lax`;
};

const storeTokens = (accessToken: string, refreshToken: string): void => {
  localStorage.setItem(TOKEN_KEYS.ACCESS_TOKEN, accessToken);
  localStorage.setItem(TOKEN_KEYS.REFRESH_TOKEN, refreshToken);
  writeCookie(accessToken);
};

export const setTokens = (accessToken: string, refreshToken: string): void => {
  if (typeof window === 'undefined') return;
  storeTokens(accessToken, refreshToken);
  noteOwnSessionWrite();
};

export const clearTokens = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(TOKEN_KEYS.REFRESH_TOKEN);
  // Drop the cookie too, so the proxy bounces to /login instead of
  // rendering a dashboard that cannot load anything.
  clearCookie();
  // The browser push subscription belongs to the user whose session just
  // ended; drop it so the next account on this browser can't receive it.
  endPushSession();
  // Only the legacy unscoped drafts: this also runs on an involuntary session
  // end (expiry), which must not cost the user their per-user draft. Explicit
  // logout additionally calls clearOnboardingDrafts().
  purgeLegacyDrafts();
  noteOwnSessionWrite();
};

/**
 * A dead session should not leave you sitting on a dashboard where every
 * request 401s. Drop the credentials and send the browser to /login.
 */
const endSession = (reason: 'expired' | 'suspended' = 'expired'): void => {
  if (typeof window === 'undefined') return;
  clearTokens();
  // jsdom has no navigation, so assigning `href` under test logs a
  // "Not implemented" stack trace that reads like a failure in CI. Clearing
  // the tokens is the part the tests care about; the redirect is browser-only.
  if (process.env.NODE_ENV === 'test') return;
  if (!window.location.pathname.startsWith('/login')) {
    window.location.href = `/login?${reason}=1`;
  }
};

/**
 * True when a request that started as `startedAs` would now be sent as a
 * different account. Both ids have to be readable: a request that started with
 * none has no owner to protect (signed out, or a token without a `sub`), which
 * keeps the recovery of a missing access token from a valid refresh token
 * working; and a session with none now was ended, not handed over, so the
 * refresh still runs and routes to /login as before.
 */
const sessionMovedOn = (startedAs: string | null): boolean => {
  if (startedAs === null) return false;
  const current = getSessionUserId();
  return current !== null && current !== startedAs;
};

/**
 * The credentials a piece of work installed or started under, so it can tell
 * later whether the stored session is still its own. Storage is shared with
 * every tab, so "later" includes a sign-in that happened somewhere else.
 */
export interface SessionClaim {
  refreshToken: string | null;
  userId: string | null;
}

/** Account the stored tokens name: the access token's, else the refresh token's. */
const storedUserId = (): string | null =>
  getSessionUserId() ?? tokenSubject(getRefreshToken());

export const claimSession = (): SessionClaim => ({
  refreshToken: getRefreshToken(),
  userId: storedUserId(),
});

/**
 * Refresh tokens this tab rotated, old to new. A rotation keeps the session it
 * renews, and this is the only proof of that when the tokens name no account.
 * Bounded: a claim only ever looks a few rotations back.
 */
const rotations = new Map<string, string>();
const MAX_ROTATIONS = 16;

const noteRotation = (from: string, to: string): void => {
  if (from === to) return;
  rotations.set(from, to);
  if (rotations.size > MAX_ROTATIONS) {
    const oldest = rotations.keys().next().value;
    if (oldest !== undefined) rotations.delete(oldest);
  }
};

/** True when `stored` was reached from `claimed` through this tab's own rotations. */
const rotatedFrom = (claimed: string | null, stored: string): boolean => {
  let token = claimed;
  for (let step = 0; token !== null && step < MAX_ROTATIONS; step += 1) {
    token = rotations.get(token) ?? null;
    if (token === stored) return true;
  }
  return false;
};

/**
 * True while the stored session is the one `claim` was taken from. It is when
 * any of these holds:
 *
 *  - nothing is stored (there is nobody else's session to protect);
 *  - the refresh token is the claimed one;
 *  - the refresh token is one this tab's own refresh rotated the claimed one
 *    into. Needed when the claim names no account (a refresh token with no
 *    readable access token): the first authenticated call then rotates the
 *    tokens, and without this the logout that made the call no longer
 *    recognised its own session and left it signed in;
 *  - the stored tokens name the claimed account (a rotation made elsewhere).
 *
 * Anything else is treated as someone else's session, including the one case
 * that cannot be told apart: a claim with no account id whose tokens were
 * replaced from another tab. That is either the same account's rotation there
 * or a different account's sign-in, and ending a session on a guess would
 * sign a stranger out, so it is left alone. A sign-in never matches the
 * rotation rule: its refresh token did not come out of the claimed one.
 */
export const sessionStillHeldBy = (claim: SessionClaim): boolean => {
  const refreshToken = getRefreshToken();
  if (refreshToken === null && getAccessToken() === null) return true;
  if (refreshToken !== null && refreshToken === claim.refreshToken) return true;
  if (refreshToken !== null && rotatedFrom(claim.refreshToken, refreshToken)) return true;
  return claim.userId !== null && storedUserId() === claim.userId;
};

/**
 * `clearTokens`, but only for the session `claim` was taken from. A failed
 * sign-in or a logout that finishes after another account signed in must not
 * sign that account out. Returns whether the credentials were cleared.
 */
export const clearTokensIfHeldBy = (claim: SessionClaim): boolean => {
  if (!sessionStillHeldBy(claim)) return false;
  clearTokens();
  return true;
};

class ApiClient {
  private baseUrl: string;
  private isRefreshing = false;
  private refreshPromise: Promise<void> | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async refreshAccessToken(): Promise<void> {
    if (this.isRefreshing && this.refreshPromise) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = (async () => {
      // The refresh token this attempt sent, once it has read one.
      let sent: string | null = null;
      try {
        const refreshToken = getRefreshToken();
        if (!refreshToken) {
          throw new ApiError('No refresh token available', 401, 'Unauthorized');
        }
        // This refresh speaks for the session that holds `refreshToken`. If the
        // stored one is different when the response lands, someone else signed
        // in meanwhile: neither install this result over their tokens nor clear
        // them because it failed. Compared on the refresh token, so it also
        // holds when the access token names no account.
        sent = refreshToken;
        const superseded = (): boolean => getRefreshToken() !== refreshToken;
        const endOwnSession = (): void => {
          if (superseded()) throw new RefreshSupersededError();
          clearTokens();
        };

        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ refreshToken }),
        });

        let responseData;
        try {
          responseData = await response.json();
        } catch {
          endOwnSession();
          throw new ApiError('Invalid response from server', response.status, 'Bad Response');
        }

        if (!response.ok) {
          endOwnSession();
          const errorResponse = responseData as ApiErrorResponse;
          throw new ApiError(
            errorResponse.message || 'Token refresh failed',
            errorResponse.statusCode || response.status,
            errorResponse.error,
            errorResponse.path,
            errorResponse.code,
            errorResponse.details
          );
        }

        // The API nests these: { data: { tokens: { accessToken, refreshToken } } }.
        // Reading data.accessToken directly stored "undefined" and wedged the
        // session into a permanent 401 loop.
        const successResponse = responseData as ApiSuccessResponse<RefreshTokenResponse>;
        const tokens = successResponse.data?.tokens;
        if (!tokens?.accessToken || !tokens?.refreshToken) {
          endOwnSession();
          throw new ApiError('Malformed refresh response', 401, 'Refresh Failed');
        }
        // No await between this check and the write.
        if (superseded()) throw new RefreshSupersededError();
        noteRotation(refreshToken, tokens.refreshToken);
        storeTokens(tokens.accessToken, tokens.refreshToken);
        // Not an own write: it renewed whatever was stored, which is another
        // account's when its sign-in elsewhere has not reached this tab yet.
        noteOwnSessionRefresh();
      } catch (error) {
        if (error instanceof ApiError || error instanceof RefreshSupersededError) throw error;
        // The request itself failed (network). Same rule: only our own session.
        if (sent !== null && getRefreshToken() !== sent) throw new RefreshSupersededError();
        clearTokens();
        throw new ApiError('Token refresh failed', 401, 'Refresh Failed');
      } finally {
        this.isRefreshing = false;
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private async request<T>(
    method: RequestMethod,
    endpoint: string,
    data?: unknown,
    config?: RequestConfig,
    retryCount = 0
  ): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    const isAuthRequired = config?.auth !== false;
    // Whose request this is. A 401 is only retried while the session still
    // belongs to this account (see `sessionMovedOn`).
    const startedAs = isAuthRequired ? getSessionUserId() : null;

    if (config?.params) {
      Object.entries(config.params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData;

    const { headers: callerHeaders, ...restConfig } = config ?? {};
    const headers: Record<string, string> = {};
    new Headers(callerHeaders).forEach((value, key) => {
      headers[key] = value;
    });

    if (!isFormData && !headers['content-type']) {
      headers['Content-Type'] = 'application/json';
    }

    if (isAuthRequired) {
      const accessToken = getAccessToken();
      if (accessToken) {
        delete headers['authorization']; // replace, never duplicate, a caller-supplied value
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
    }

    const response = await fetch(url.toString(), {
      ...restConfig,
      method,
      body: data ? (isFormData ? (data as FormData) : JSON.stringify(data)) : undefined,
      headers,
    });

    // Read the body once: a stream can't be consumed twice, and proxies answer
    // 502/413 with HTML while 204 has no body at all.
    const rawBody = await response.text();
    let responseData: unknown = {};
    if (rawBody) {
      try {
        responseData = JSON.parse(rawBody);
      } catch {
        if (!response.ok) {
          throw new ApiError(
            rawBody.trim().startsWith('<') ? 'Request failed' : rawBody.slice(0, 200),
            response.status,
            'Unknown error'
          );
        }
        responseData = {};
      }
    }

    if (!response.ok) {
      if (response.status === 401 && isAuthRequired && retryCount === 0) {
        // Another account signed in while this was in flight: its session is
        // healthy, so neither refresh it nor end it, and never replay.
        if (sessionMovedOn(startedAs)) throw sessionChanged(endpoint);
        try {
          await this.refreshAccessToken();
        } catch (refreshError) {
          // The stored credentials were replaced while the refresh was in
          // flight, and its result was dropped. Whoever holds the session now
          // has a healthy one: do not end it.
          if (refreshError instanceof RefreshSupersededError && getRefreshToken() !== null) {
            // Same account, newer tokens (another tab refreshed or signed in
            // again): send once more with those.
            if (startedAs !== null && getSessionUserId() === startedAs) {
              return this.request<T>(method, endpoint, data, config, retryCount + 1);
            }
            throw sessionChanged(endpoint);
          }
          // An account suspended mid-session fails here, at refresh — say so
          // on the login page rather than calling it an expired session.
          const suspended =
            refreshError instanceof ApiError && refreshError.code === ACCOUNT_SUSPENDED_CODE;
          endSession(suspended ? 'suspended' : 'expired');
          const errorResponse = responseData as ApiErrorResponse;
          throw new ApiError(
            errorResponse.message || 'Authentication failed',
            errorResponse.statusCode || response.status,
            errorResponse.error,
            errorResponse.path,
            errorResponse.code,
            errorResponse.details
          );
        }
        // The retry below reads the stored token again. If the account changed
        // during the refresh, that would send this request with the next
        // account's credentials: a write would be applied to the wrong account,
        // and a read would hand its data to a caller that asked as someone else.
        // No await sits between this check and the retry's token read.
        if (sessionMovedOn(startedAs)) throw sessionChanged(endpoint);
        return this.request<T>(method, endpoint, data, config, retryCount + 1);
      }

      const errorResponse = responseData as ApiErrorResponse;
      throw new ApiError(
        errorResponse.message || 'Request failed',
        errorResponse.statusCode || response.status,
        errorResponse.error,
        errorResponse.path,
        errorResponse.code,
        errorResponse.details
      );
    }

    return responseData as T;
  }

  get<T>(endpoint: string, config?: RequestConfig): Promise<T> {
    return this.request<T>('GET', endpoint, undefined, config);
  }

  post<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>('POST', endpoint, data, config);
  }

  put<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>('PUT', endpoint, data, config);
  }

  patch<T>(endpoint: string, data?: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>('PATCH', endpoint, data, config);
  }

  delete<T>(endpoint: string, config?: RequestConfig): Promise<T> {
    return this.request<T>('DELETE', endpoint, undefined, config);
  }

  /** DELETE for endpoints that identify the target in the JSON body. */
  deleteWithBody<T>(endpoint: string, data: unknown, config?: RequestConfig): Promise<T> {
    return this.request<T>('DELETE', endpoint, data, config);
  }
}

export const apiClient = new ApiClient(env.NEXT_PUBLIC_API_URL);

/**
 * Turn any thrown value into a message worth showing a user.
 *
 * Prefer the backend's own message (and its field-level validation details) over a
 * generic string — a handyman who hits `INVALID_VERIFICATION_TRANSITION` needs to see
 * what the server actually said, not "something went wrong".
 */
export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof ApiError) {
    return error.displayMessage || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};
