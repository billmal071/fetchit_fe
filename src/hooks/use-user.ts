'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userService } from '@/lib/user';
import type { ApiError } from '@/lib/api-client';
import type { User } from '@/types/auth';

export const userKeys = {
  me: ['user', 'me'] as const,
};

export function useCurrentUser() {
  return useQuery<User, ApiError>({
    queryKey: userKeys.me,
    queryFn: () => userService.getMe(),
    staleTime: 5 * 60 * 1000,
  });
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
