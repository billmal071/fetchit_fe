'use client';

import { useRef } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { notificationService } from '@/lib/notifications';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api';
import type {
  MarkAllReadResult,
  Notification,
  NotificationListParams,
} from '@/types/notifications';

export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (params: NotificationListParams) => [...notificationKeys.lists(), params] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
};

type QueryOpts<T> = Omit<UseQueryOptions<T, ApiError>, 'queryKey' | 'queryFn'>;

const UNREAD_POLL_MS = 60_000;

export function useNotifications(
  params: NotificationListParams = {},
  options?: QueryOpts<PaginatedResponse<Notification>>
) {
  return useQuery<PaginatedResponse<Notification>, ApiError>({
    queryKey: notificationKeys.list(params),
    queryFn: () => notificationService.list(params),
    ...options,
  });
}

/** Paged list for the bell dropdown ("Load more"). Pages follow `meta.totalPages`. */
export function useInfiniteNotifications(limit: number, options?: { enabled?: boolean }) {
  return useInfiniteQuery<PaginatedResponse<Notification>, ApiError>({
    queryKey: [...notificationKeys.lists(), 'infinite', limit],
    queryFn: ({ pageParam }) => notificationService.list({ page: pageParam as number, limit }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.meta && last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined,
    ...options,
  });
}

export function useUnreadCount(options?: QueryOpts<number>) {
  return useQuery<number, ApiError>({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationService.getUnreadCount(),
    refetchInterval: UNREAD_POLL_MS,
    refetchOnWindowFocus: true,
    ...options,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  // Ids whose optimistic decrement is already applied and not yet settled, so
  // marking the same notification twice quickly only decrements once.
  const inFlight = useRef(new Set<string>());
  return useMutation<
    void,
    ApiError,
    { id: string; wasUnread?: boolean },
    { previousCount: number | undefined; decremented: boolean }
  >({
    mutationFn: ({ id }) => notificationService.markRead(id),
    onMutate: async ({ id, wasUnread = true }) => {
      const duplicate = inFlight.current.has(id);
      inFlight.current.add(id);
      await queryClient.cancelQueries({ queryKey: notificationKeys.unreadCount() });
      const previousCount = queryClient.getQueryData<number>(notificationKeys.unreadCount());
      const decremented = wasUnread && !duplicate && previousCount !== undefined;
      if (decremented) {
        queryClient.setQueryData(
          notificationKeys.unreadCount(),
          Math.max(0, (previousCount as number) - 1)
        );
      }
      return { previousCount, decremented };
    },
    onError: (_error, _vars, context) => {
      if (context?.decremented && context.previousCount !== undefined) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.previousCount);
      }
    },
    onSettled: (_data, _error, { id }) => {
      inFlight.current.delete(id);
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<MarkAllReadResult, ApiError, void, { previousCount: number | undefined }>({
    mutationFn: () => notificationService.markAllRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.unreadCount() });
      const previousCount = queryClient.getQueryData<number>(notificationKeys.unreadCount());
      queryClient.setQueryData(notificationKeys.unreadCount(), 0);
      return { previousCount };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousCount !== undefined) {
        queryClient.setQueryData(notificationKeys.unreadCount(), context.previousCount);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
