'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService, type UpdateMePayload } from '@/lib/user';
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
        void queryClient.cancelQueries();
        queryClient.clear();
        if (user) queryClient.setQueryData(userKeys.me, user);
      },
      /** Drop everything on sign-out. */
      endSession() {
        // Stop in-flight reads and drop cached/pending mutations so a late
        // response cannot repopulate the cache for the next account.
        void queryClient.cancelQueries();
        queryClient.clear();
      },
    }),
    [queryClient]
  );
}

export function useUpdateCurrentUser() {
  const queryClient = useQueryClient();
  return useMutation<User, ApiError, UpdateMePayload, { userId?: string }>({
    mutationFn: (data) => userService.updateMe(data),
    onMutate: () => ({ userId: queryClient.getQueryData<User>(userKeys.me)?.id }),
    onSuccess: (user, _vars, context) => {
      // Skip when the account that started this edit is no longer signed in.
      const current = queryClient.getQueryData<User>(userKeys.me)?.id;
      if (context?.userId && context.userId === current) {
        queryClient.setQueryData(userKeys.me, user);
      }
    },
  });
}
