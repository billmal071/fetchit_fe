import { authService } from '@/lib/auth';
import { claimSession, clearTokensIfHeldBy, sessionStillHeldBy } from '@/lib/api-client';
import { clearOnboardedMarker } from '@/lib/onboarding';
import { clearOnboardingDrafts } from '@/lib/onboarding-draft';
import { teardownPushSubscription } from '@/lib/push';

/**
 * Explicit logout of the session stored when this is called. Never throws: the
 * local credentials go even when the backend call fails.
 *
 * Storage is shared with every tab, so another account can sign in while the
 * calls below are in flight. Its session is not this logout's to end: from then
 * on nothing is revoked or cleared, and the caller only resets its own tab.
 */
export async function signOutOfSession(): Promise<void> {
  const claim = claimSession();
  // Best effort, and before the token is cleared so the DELETE is authorised.
  // Once the session is no longer this one's it sends nothing authenticated,
  // but still drops the browser subscription unless the next account adopted it.
  await teardownPushSubscription(undefined, () => sessionStillHeldBy(claim));
  try {
    if (sessionStillHeldBy(claim)) await authService.logout();
  } catch (error) {
    console.error('Logout error:', error);
  }
  if (!clearTokensIfHeldBy(claim)) return;
  // Explicit logout: also drop this user's onboarding draft.
  clearOnboardingDrafts();
  // Otherwise the next account on this device skips the role picker.
  clearOnboardedMarker();
}
