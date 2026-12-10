/**
 * Onboarding drafts autosave to localStorage so a reload doesn't lose a long
 * form. They must never hold secrets or identity data (passwords, ID/NIN,
 * account numbers, image data URLs), are keyed per user, and are wiped on
 * logout (see `clearOnboardingDrafts`, called from `clearTokens`).
 */
export const DRAFT_KEY_PREFIXES = ['shopper_onboarding_draft', 'handyman_onboarding_draft'] as const;

export const draftKey = (base: string, userId: string): string => `${base}:${userId}`;

/** Fields that are never written to a draft; the user re-enters them after a reload. */
export const omitFields = <T extends object, K extends keyof T>(value: T, keys: readonly K[]): Omit<T, K> => {
  const copy = { ...value };
  for (const key of keys) delete copy[key];
  return copy;
};

/** Best-effort write: a full quota or disabled storage must not crash the page. */
export const saveDraft = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded / storage unavailable: drafts are a convenience only.
  }
};

export const removeDraft = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

/**
 * Removes the legacy unscoped drafts (pre-hardening, may hold plaintext PII).
 * Safe on any session end: per-user drafts are secret-free and survive.
 */
export const purgeLegacyDrafts = (): void => {
  DRAFT_KEY_PREFIXES.forEach((key) => removeDraft(key));
};

/** Removes every onboarding draft. Only for an explicit logout. */
export const clearOnboardingDrafts = (): void => {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && DRAFT_KEY_PREFIXES.some((p) => key === p || key.startsWith(`${p}:`))) {
        doomed.push(key);
      }
    }
    doomed.forEach((key) => localStorage.removeItem(key));
  } catch {
    // ignore
  }
};
