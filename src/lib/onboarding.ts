import { UserRole } from '@/types/auth';
import type { User } from '@/types/auth';

/**
 * Where a signed-in user belongs, and whether the role picker should open.
 *
 * Shared by the login form and the `/onboarding` guard so both agree — they
 * previously disagreed, which is how an onboarded user ended up back on the
 * role picker.
 *
 * ⚠ API gap: the database has `users.onboarded_at` (set by `POST
 * /users/onboard`), but `UserResponseDto` doesn't expose it. CUSTOMER is the
 * role registration assigns by default, so without that field a CUSTOMER who
 * chose to stay a customer looks identical to one who never picked a role.
 * When the API sends `onboardedAt`, it is used and is definitive. Until then
 * this falls back to `lastLoginAt` plus a local marker keyed by user id. A
 * specialized role is always definitive, because only onboarding can set one.
 */

const MARKER_PREFIX = 'fetchit_onboarded:';
/**
 * Set when login decides an account must pick a role. Needed because
 * `lastLoginAt` is only null in the login response itself: the API stamps it
 * during login, so every later `GET /users/me` — including the one the role
 * picker makes — already says "logged in before" and would skip the picker.
 */
const PENDING_PREFIX = 'fetchit_onboarding_pending:';
/** The old single per-browser marker, which leaked between accounts. */
const LEGACY_KEY = 'fetchit_onboarding_complete';

/** Called once the role picker succeeds. */
export function markOnboarded(userId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(MARKER_PREFIX + userId, '1');
    localStorage.removeItem(PENDING_PREFIX + userId);
  } catch {
    // Private-mode storage failures must not break the redirect.
  }
}

/**
 * Marks an account as needing the role picker before its first redirect
 * decides where it goes. Exported for the OAuth callback: by the time it can
 * ask the API, `updateLastLogin` has already run server-side, so
 * `needsRoleSelection`'s `lastLoginAt` fallback can no longer tell a brand-new
 * signup apart from a returning user — the caller has to say so explicitly.
 */
export function markPending(userId: string | undefined): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    localStorage.setItem(PENDING_PREFIX + userId, '1');
  } catch {
    // Ignore: worst case the picker is skipped, as before.
  }
}

function isPending(userId: string | undefined): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return localStorage.getItem(PENDING_PREFIX + userId) === '1';
  } catch {
    return false;
  }
}

/**
 * Removes the legacy per-browser marker. Per-user markers stay: they belong to
 * an account, so they can't make a different account skip the role picker.
 */
export function clearOnboardedMarker(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    // Ignore.
  }
}

function hasLocalMarker(userId: string | undefined): boolean {
  if (typeof window === 'undefined' || !userId) return false;
  try {
    return localStorage.getItem(MARKER_PREFIX + userId) === '1';
  } catch {
    return false;
  }
}

type OnboardingUser = Pick<User, 'id' | 'role' | 'lastLoginAt' | 'onboardedAt'>;

/** The dashboard for a role that only onboarding can assign, else null. */
export function dashboardForRole(role: string | undefined): string | null {
  switch (role?.toUpperCase()) {
    case UserRole.HANDYMAN:
      return '/handymen';
    case UserRole.PERSONAL_SHOPPER:
    case 'SHOPPER':
      return '/shopper';
    case UserRole.ADMIN:
      return '/admin';
    default:
      return null;
  }
}

/**
 * True when the account still needs to pick a role.
 *
 * A specialized role proves onboarding happened. A CUSTOMER is only treated as
 * needing the picker when nothing suggests they have been here before — no
 * previous login and no local marker.
 */
export function needsRoleSelection(user: OnboardingUser): boolean {
  if (dashboardForRole(user.role)) return false;

  // Definitive once the API exposes it: `null` means never onboarded.
  if (user.onboardedAt !== undefined) return !user.onboardedAt;

  if (hasLocalMarker(user.id)) return false;
  // Login already decided this account must choose; don't re-guess from a
  // `lastLoginAt` that login itself has just set.
  if (isPending(user.id)) return true;

  const role = user.role?.toUpperCase();
  if (role !== UserRole.CUSTOMER) {
    // An unrecognised or missing role means onboarding never completed.
    return true;
  }

  return !user.lastLoginAt;
}

/**
 * Where to send a user straight after login.
 *
 * Note the deliberate absence of any "account age" heuristic: the previous
 * version treated every account created in the last 30 minutes as a first
 * login, so signing up, onboarding, then logging in again inside half an hour
 * dropped you back on the role picker.
 */
export function destinationAfterLogin(user: OnboardingUser): string {
  const dashboard = dashboardForRole(user.role);
  if (dashboard) return dashboard;

  if (needsRoleSelection(user)) {
    // Remember the decision for this account until a role is chosen.
    markPending(user.id);
    return '/onboarding';
  }

  // Everything else is a customer.
  return '/customer';
}
