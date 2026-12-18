'use client';

import { useEffect } from 'react';
import { purgeLegacyDrafts } from '@/lib/onboarding-draft';

/** Drops legacy unscoped onboarding drafts once per app load. */
export function DraftPurge() {
  useEffect(() => {
    purgeLegacyDrafts();
  }, []);
  return null;
}
