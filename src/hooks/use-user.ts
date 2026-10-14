'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService } from '@/lib/user';
import type { ApiError } from '@/lib/api-client';
import type { User } from '@/types/auth';

export const userKeys = {
  me: ['user', 'me'] as const,
};

export function useCurrentUser(options?: { refetchOnMount?: boolean | 'always' }) {
  return useQuery<User, ApiError>({
    queryKey: userKeys.me,
    queryFn: () => userService.getMe(),
    staleTime: 5 * 60 * 1000,
    ...options,
  });
}

/**
 * Cache hygiene around sign-in and sign-out.
 *
 * Navigation between login and the dashboards is client-side, so the React
 * Query cache outlives a session. Without this, the previous account's
 * `users/me` (role included) was served to the next account for up to five
 * minutes — which sent a brand-new account straight to the last user's
 * dashboard instead of the role picker.
 */
export function useSessionCache() {
  const queryClient = useQueryClient();
  return useMemo(
    () => ({
      /** Drop everything from the previous session and seed the new user. */
      startSession(user?: User) {
        queryClient.clear();
        if (user) queryClient.setQueryData(userKeys.me, user);
      },
      /** Drop everything on sign-out. */
      endSession() {
        queryClient.clear();
      },
    }),
    [queryClient]
  );
}

export function useUpdateCurrentUser() {
  const queryClient = useQueryClient();
  return useMutation<User, ApiError, Partial<Pick<User, 'username' | 'phone' | 'avatar'>>>({
    mutationFn: (data) => userService.updateMe(data),
    onSuccess: (user) => {
      queryClient.setQueryData(userKeys.me, user);
    },
  });
}
