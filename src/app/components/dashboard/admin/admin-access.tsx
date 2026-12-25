'use client';

import { createContext, useContext } from 'react';

export interface AdminAccess {
  /** The latest admin role check succeeded and no re-check is in flight. */
  isVerified: boolean;
  /** The latest role re-check failed (e.g. a 5xx); the layout withholds the page meanwhile. */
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
 * Role-check state from the admin layout. After a failed re-check the layout
 * keeps the shell but withholds the page until a check succeeds; while a
 * re-check is merely in flight the page stays, so content that must not be
 * used on a stale check (KYC document links) reads `isVerified` here.
 */
export function useAdminAccess(): AdminAccess {
  return useContext(AdminAccessContext);
}
