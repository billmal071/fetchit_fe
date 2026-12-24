'use client';

import { createContext, useContext } from 'react';

export interface AdminAccess {
  /** The latest admin role check succeeded and no re-check is in flight. */
  isVerified: boolean;
  /** The latest role re-check failed (e.g. a 5xx while the shell stays open). */
  isError: boolean;
  retry: () => void;
}

// Fail closed: outside the admin shell nothing has verified the role.
const AdminAccessContext = createContext<AdminAccess>({
  isVerified: false,
  isError: false,
  retry: () => {},
});

export const AdminAccessProvider = AdminAccessContext.Provider;

/**
 * Role-check state from the admin layout. The shell stays open through a
 * transient re-check failure, so sensitive content (KYC document links) must
 * read this and stay unusable until a check succeeds.
 */
export function useAdminAccess(): AdminAccess {
  return useContext(AdminAccessContext);
}
