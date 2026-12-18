'use client';

import { useCallback, useEffect, useState } from 'react';
import { draftKey, removeDraft, saveDraft } from '@/lib/onboarding-draft';

interface Options {
  /** Draft key base, e.g. `shopper_onboarding_draft`. */
  base: string;
  /** Current user's id; drafts are only stored/restored when known. */
  userId: string | undefined;
  /** True while users/me is still loading (no draft decision can be made yet). */
  userPending: boolean;
  /** Puts the form back to its pristine state (called before any restore). */
  reset: () => void;
  /** Applies a parsed saved draft to the form. */
  restore: (saved: Record<string, unknown>) => void;
  /** Secret-free snapshot of the form to persist. */
  snapshot: unknown;
}

/**
 * Per-user onboarding draft lifecycle. `ready` is false only while users/me is
 * loading; if it settles without a user (error), the form becomes ready with
 * no draft restored or saved. A key change resets the form first, so one
 * user's values are never saved under another user's key.
 */
export function useOnboardingDraft({
  base,
  userId,
  userPending,
  reset,
  restore,
  snapshot,
}: Options) {
  const key = userId ? draftKey(base, userId) : null;
  // While users/me is loading with no user there is nothing to decide yet.
  const pending = userPending && !key;
  // undefined = nothing resolved yet; null = resolved with no user.
  const [loadedKey, setLoadedKey] = useState<string | null | undefined>(undefined);

  // Load on key change, during render ("adjusting state when a key changes"),
  // so no effect has to set state. Reset first so one user's values are never
  // saved under another user's key; a corrupt draft starts clean.
  if (!pending && loadedKey !== key) {
    setLoadedKey(key);
    reset();
    if (key) {
      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') restore(parsed);
      } catch {
        // A corrupt draft should not block onboarding; start clean.
      }
    }
  }

  const ready = !pending && loadedKey === key;

  useEffect(() => {
    if (!ready || !key) return;
    saveDraft(key, snapshot);
  }, [ready, key, snapshot]);

  const clear = useCallback(() => {
    if (key) removeDraft(key);
  }, [key]);

  return { ready, clear };
}
