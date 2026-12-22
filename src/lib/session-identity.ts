/**
 * Who is signed in right now, read from the stored access token's `sub`.
 *
 * Used to tie an in-flight mutation to the session that started it: cached data ids can be
 * absent (empty cache right after an account switch), the token subject cannot. A token refresh
 * keeps the same `sub`; a login as someone else or a cleared token changes it.
 *
 * Deliberately independent of api-client so it needs no change there. It reads the same
 * `accessToken` localStorage key api-client writes in `setTokens`.
 */
const ACCESS_TOKEN_KEY = 'accessToken';

export function readSessionIdentity(): string | null {
  if (typeof window === 'undefined') return null;
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!token || token === 'undefined' || token === 'null') return null;
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const sub = (JSON.parse(json) as { sub?: unknown }).sub;
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}
