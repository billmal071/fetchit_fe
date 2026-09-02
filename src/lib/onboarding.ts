import { UserRole } from '@/types/auth';
import type { User } from '@/types/auth';

/**
 * Where a signed-in user belongs, and whether the role picker should open.
 *
 * Shared by the login form and the `/onboarding` guard so both agree — they
 * previously disagreed, which is how an onboarded user ended up back on the
 * role picker.
 *
 * ⚠ API gap: `UserResponseDto` exposes no "has completed onboarding" flag, and
 * CUSTOMER is the role registration assigns by default. So for a CUSTOMER we
 * cannot tell "chose to stay a customer" from "never picked a role" — the two
 * look identical on the wire. Until the backend adds an explicit flag (e.g.
 * `onboardingCompletedAt`), this falls back to `lastLoginAt` plus a local
 * marker, which is per-device. A specialized role is definitive, because only
 * `POST /users/onboard` can set one.
 */

const ONBOARDED_KEY = 'fetchit_onboarding_complete';

/** Called once the role picker succeeds. */
export function markOnboarded(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // Private-mode storage failures must not break the redirect.
  }
}

export function clearOnboardedMarker(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ONBOARDED_KEY);
  } catch {
    // Ignore.
  }
}

function hasLocalMarker(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(ONBOARDED_KEY) === '1';
  } catch {
    return false;
  }
}

/** The dashboard for a role that only onboarding can assign, else null. */
export function dashboardForRole(role: string | undefined): string | null {
  switch (role?.toUpperCase()) {
    case UserRole.HANDYMAN:
      return '/handymen';
    case UserRole.PERSONAL_SHOPPER:
    case 'SHOPPER':
      return '/shopper';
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
export function needsRoleSelection(user: Pick<User, 'role' | 'lastLoginAt'>): boolean {
  if (dashboardForRole(user.role)) return false;

  const role = user.role?.toUpperCase();
  if (role !== UserRole.CUSTOMER) {
    // An unrecognised or missing role means onboarding never completed.
    return !hasLocalMarker();
  }

  const hasLoggedInBefore = Boolean(user.lastLoginAt);
  return !hasLoggedInBefore && !hasLocalMarker();
}

/**
 * Where to send a user straight after login.
 *
 * Note the deliberate absence of any "account age" heuristic: the previous
 * version treated every account created in the last 30 minutes as a first
 * login, so signing up, onboarding, then logging in again inside half an hour
 * dropped you back on the role picker.
 */
export function destinationAfterLogin(
  user: Pick<User, 'role' | 'lastLoginAt'>
): string {
  const dashboard = dashboardForRole(user.role);
  if (dashboard) return dashboard;

  if (needsRoleSelection(user)) return '/onboarding';

  // Everything else is a customer, including ADMIN, which has no route yet.
  return '/customer';
}
