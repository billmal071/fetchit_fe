'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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
  // undefined = nothing resolved yet; null = resolved with no user.
  const [loadedKey, setLoadedKey] = useState<string | null | undefined>(undefined);
  const cbRef = useRef({ reset, restore });
  // Effects run in order, so this is current before the load effect below.
  useEffect(() => {
    cbRef.current = { reset, restore };
  });

  useEffect(() => {
    if (userPending && !key) return;
    cbRef.current.reset();
    if (key) {
      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') cbRef.current.restore(parsed);
      } catch {
        // A corrupt draft should not block onboarding; start clean.
      }
    }
    // Syncing with an external system (localStorage) on key change.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadedKey(key);
  }, [key, userPending]);

  const ready = loadedKey === key && !(userPending && !key);

  useEffect(() => {
    if (!ready || !key) return;
    saveDraft(key, snapshot);
  }, [ready, key, snapshot]);

  const clear = useCallback(() => {
    if (key) removeDraft(key);
  }, [key]);

  return { ready, clear };
}
