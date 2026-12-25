'use client';

import { useEffect, useState } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminService, adminShopperService } from '@/lib/admin';
import { adminShoppingConfigService } from '@/lib/admin-shopping-config';
import { SHOPPING_CONFIG_STALE_CODE, isSessionChangedError, type ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/handyman';
import type {
  AdminHandymanDocument,
  AdminHandymanProfile,
  AdminShopperApplication,
  ApproveShopperPayload,
  PendingHandymenParams,
  RejectShopperPayload,
  ShopperApplicationsParams,
  ReviewDocumentPayload,
  ApproveHandymanPayload,
  RejectHandymanPayload,
} from '@/types/admin';
import type { ShoppingConfig, UpdateShoppingConfigPayload } from '@/types/shopping-config';

export const adminKeys = {
  all: ['admin'] as const,
  pending: () => [...adminKeys.all, 'pending-handymen'] as const,
  pendingList: (params: PendingHandymenParams) => [...adminKeys.pending(), params] as const,
  shoppers: () => [...adminKeys.all, 'shopper-applications'] as const,
  shopperList: (params: ShopperApplicationsParams) => [...adminKeys.shoppers(), 'list', params] as const,
  shopperReview: (id: string) => [...adminKeys.shoppers(), 'review', id] as const,
  shoppingConfig: () => [...adminKeys.all, 'shopping-config'] as const,
  review: (profileId: string) => [...adminKeys.all, 'handyman-review', profileId] as const,
};

// Lives outside adminKeys.all so purging the admin cache does not erase it.
const ADMIN_DENIED_KEY = ['access', 'admin-denied'] as const;

/**
 * A denial is final: do not spend retries (and keep stale data on screen) before showing it.
 * A read refused because the session changed account is not retried either:
 * the retry would run as the next account, for a caller that asked as the last.
 */
export function retryUnlessDenied(count: number, error: unknown): boolean {
  return !isAccessDenied(error) && !isSessionChangedError(error) && count < 3;
}

/**
 * When the admin API last refused this session (0 = never). Every admin read
 * loaded before it is masked, so a denial seen by one consumer hides contact
 * details and signed links held by the others too.
 */
function useAdminDeniedAt(): number {
  const { data } = useQuery<number>({
    queryKey: ADMIN_DENIED_KEY,
    queryFn: () => 0,
    enabled: false,
    initialData: 0,
    staleTime: Infinity,
    gcTime: Infinity,
  });
  return data;
}

/** Wrap every admin read: on denial purge the admin cache and never show data loaded before it. */
function useAdminGuard<T extends UseQueryResult<unknown, ApiError>>(query: T): T {
  const queryClient = useQueryClient();
  const deniedAt = useAdminDeniedAt();
  const denied = isAccessDenied(query.error);
  useEffect(() => {
    if (!denied) return;
    queryClient.setQueryData(ADMIN_DENIED_KEY, Date.now());
    purgeAfterDenial(queryClient);
  }, [denied, queryClient]);
  // Placeholder data reports dataUpdatedAt 0, so judge it by when the data it
  // stands in for was really loaded: the last non-placeholder result seen here.
  const [realUpdatedAt, setRealUpdatedAt] = useState(0);
  // A data-less result (e.g. a first error after a filter change) reports
  // dataUpdatedAt 0 and must not reset it, or a later valid placeholder would
  // be judged as loaded at 0 and masked as pre-denial data.
  if (!query.isPlaceholderData && query.data !== undefined && realUpdatedAt !== query.dataUpdatedAt) {
    setRealUpdatedAt(query.dataUpdatedAt);
  }
  const loadedAt = query.isPlaceholderData ? realUpdatedAt : query.dataUpdatedAt;
  const masked = denied || (deniedAt > 0 && loadedAt <= deniedAt);
  return masked ? { ...query, data: undefined } : query;
}

export function usePendingHandymen(params: PendingHandymenParams = {}) {
  return useAdminGuard(
    useQuery<PaginatedResponse<AdminHandymanProfile>, ApiError>({
      queryKey: adminKeys.pendingList(params),
      queryFn: () => adminService.getPendingHandymen(params),
    })
  );
}

/**
 * An explicit denial (expired session or lost admin role), not a transient failure.
 * ApiClient's refusal to replay after the session changed account also carries
 * 401, but the server denied nothing: it is a superseded result, not a denial.
 */
export function isAccessDenied(error: unknown): boolean {
  if (isSessionChangedError(error)) return false;
  const status = (error as { statusCode?: number } | null)?.statusCode;
  return status === 401 || status === 403;
}

/** Drop every cached admin read (applicant contact details, signed document links). */
export function purgeAdminCache(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: adminKeys.all });
}

/** Like purgeAdminCache, but a refused query keeps its error (its page explains it) and loses its data. */
function purgeAfterDenial(queryClient: QueryClient) {
  const cache = queryClient.getQueryCache();
  for (const query of cache.findAll({ queryKey: adminKeys.all })) {
    if (isAccessDenied(query.state.error)) query.setState({ data: undefined });
    else cache.remove(query);
  }
}

/**
 * Document `fileUrl`s are signed links that expire 5 minutes after the API
 * issues them, so refetch before that — otherwise an admin who reads a
 * profile for a while gets an access-denied page when opening an ID.
 */
const SIGNED_URL_REFRESH_MS = 4 * 60 * 1000;

export function useHandymanForReview(profileId: string) {
  return useAdminGuard(
    useQuery<AdminHandymanProfile, ApiError>({
      queryKey: adminKeys.review(profileId),
      queryFn: () => adminService.getHandymanForReview(profileId),
      enabled: Boolean(profileId),
      staleTime: 0,
      refetchInterval: SIGNED_URL_REFRESH_MS,
      refetchOnWindowFocus: true,
    })
  );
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
  return useDecision<ApproveHandymanPayload>(profileId, (vars) =>
    adminService.approveHandyman(profileId, vars)
  );
}

export function useRejectHandyman(profileId: string) {
  return useDecision<RejectHandymanPayload>(profileId, (vars) =>
    adminService.rejectHandyman(profileId, vars)
  );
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
    // Every document review changes the profile's version. Returned so the mutation stays
    // pending until the review is reloaded: the next decision then carries the new version
    // instead of being refused (409) for the one this review just replaced.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.review(profileId) }),
  });
}

export function useShopperApplications(params: ShopperApplicationsParams = {}) {
  return useAdminGuard(
    useQuery<PaginatedResponse<AdminShopperApplication>, ApiError>({
      queryKey: adminKeys.shopperList(params),
      queryFn: () => adminShopperService.list(params),
      placeholderData: (previous) => previous,
    })
  );
}

export function useShopperApplication(id: string) {
  return useAdminGuard(
    useQuery<AdminShopperApplication, ApiError>({
      queryKey: adminKeys.shopperReview(id),
      queryFn: () => adminShopperService.get(id),
      enabled: Boolean(id),
    })
  );
}

/** A decision moves the application out of its current state, so every list is stale. */
function useShopperDecision<TVars>(
  mutationFn: (vars: TVars) => Promise<AdminShopperApplication>
) {
  const queryClient = useQueryClient();
  return useMutation<AdminShopperApplication, ApiError, TVars>({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.shoppers() });
    },
  });
}

export function useApproveShopper(id: string) {
  return useShopperDecision<ApproveShopperPayload>((vars) =>
    adminShopperService.approve(id, vars)
  );
}

export function useRejectShopper(id: string) {
  return useShopperDecision<RejectShopperPayload>((vars) =>
    adminShopperService.reject(id, vars)
  );
}

export function useShoppingConfig() {
  return useAdminGuard(
    useQuery<ShoppingConfig, ApiError>({
      queryKey: adminKeys.shoppingConfig(),
      queryFn: () => adminShoppingConfigService.get(),
      // An HTTP error (403, 5xx) won't fix itself on retry and the page has its own Try again; only a network failure is retried.
      retry: (count, error) => !error?.statusCode && count < 2,
    })
  );
}

/**
 * The response is the full new config: put it straight in the cache, then revalidate. A stale
 * refusal (409) means someone else saved first, so fetch what they saved.
 */
export function useUpdateShoppingConfig() {
  const queryClient = useQueryClient();
  return useMutation<ShoppingConfig, ApiError, UpdateShoppingConfigPayload>({
    mutationFn: (payload) => adminShoppingConfigService.update(payload),
    onSuccess: (config) => {
      queryClient.setQueryData(adminKeys.shoppingConfig(), config);
      queryClient.invalidateQueries({ queryKey: adminKeys.shoppingConfig() });
      toast.success('Shopping configuration updated');
    },
    onError: (error) => {
      if (error.code === SHOPPING_CONFIG_STALE_CODE) {
        queryClient.invalidateQueries({ queryKey: adminKeys.shoppingConfig() });
      }
    },
  });
}
