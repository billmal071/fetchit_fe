'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '@/lib/admin';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/handyman';
import type {
  AdminHandymanDocument,
  AdminHandymanProfile,
  PendingHandymenParams,
  ReviewDocumentPayload,
} from '@/types/admin';

export const adminKeys = {
  all: ['admin'] as const,
  pending: () => [...adminKeys.all, 'pending-handymen'] as const,
  pendingList: (params: PendingHandymenParams) => [...adminKeys.pending(), params] as const,
  review: (profileId: string) => [...adminKeys.all, 'handyman-review', profileId] as const,
};

export function usePendingHandymen(params: PendingHandymenParams = {}) {
  return useQuery<PaginatedResponse<AdminHandymanProfile>, ApiError>({
    queryKey: adminKeys.pendingList(params),
    queryFn: () => adminService.getPendingHandymen(params),
  });
}

/**
 * Document `fileUrl`s are signed links that expire 5 minutes after the API
 * issues them, so refetch before that — otherwise an admin who reads a
 * profile for a while gets an access-denied page when opening an ID.
 */
const SIGNED_URL_REFRESH_MS = 4 * 60 * 1000;

export function useHandymanForReview(profileId: string) {
  return useQuery<AdminHandymanProfile, ApiError>({
    queryKey: adminKeys.review(profileId),
    queryFn: () => adminService.getHandymanForReview(profileId),
    enabled: Boolean(profileId),
    staleTime: 0,
    refetchInterval: SIGNED_URL_REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

/** Approve and reject both take the profile out of the pending queue. */
function useDecision<TVars>(
  profileId: string,
  mutationFn: (vars: TVars) => Promise<AdminHandymanProfile>
) {
  const queryClient = useQueryClient();
  return useMutation<AdminHandymanProfile, ApiError, TVars>({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.pending() });
      queryClient.invalidateQueries({ queryKey: adminKeys.review(profileId) });
    },
  });
}

export function useApproveHandyman(profileId: string) {
  return useDecision<void>(profileId, () => adminService.approveHandyman(profileId));
}

export function useRejectHandyman(profileId: string) {
  return useDecision<string>(profileId, (reason) => adminService.rejectHandyman(profileId, { reason }));
}

export function useReviewDocument(profileId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    AdminHandymanDocument,
    ApiError,
    ReviewDocumentPayload & { documentId: string }
  >({
    mutationFn: ({ documentId, ...payload }) =>
      adminService.reviewDocument(profileId, documentId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.review(profileId) });
    },
  });
}
