'use client';

import { useEffect, useRef } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { handymanService } from '@/lib/handyman';
import { getSessionUserId, type ApiError } from '@/lib/api-client';
import { userKeys } from '@/hooks/use-user';
import type { User } from '@/types/auth';
import type {
  ApplyPayload,
  AssignedRequestParams,
  CompleteProfilePayload,
  HandymanApplication,
  HandymanDashboard,
  HandymanDocument,
  HandymanProfile,
  PaginatedResponse,
  PaginationParams,
  ServiceCategory,
  ServiceRequest,
  UpdateProfilePayload,
  UploadDocumentPayload,
} from '@/types/handyman';

/** Single source of truth for cache keys, so invalidation stays honest. */
export const handymanKeys = {
  all: ['handyman'] as const,
  dashboard: () => [...handymanKeys.all, 'dashboard'] as const,
  profile: () => [...handymanKeys.all, 'profile'] as const,
  documents: () => [...handymanKeys.all, 'documents'] as const,
  applications: () => [...handymanKeys.all, 'applications'] as const,
  requests: () => [...handymanKeys.all, 'service-requests'] as const,
  assigned: (params: AssignedRequestParams) =>
    [...handymanKeys.requests(), 'assigned', params] as const,
  browseAll: () => [...handymanKeys.requests(), 'browse'] as const,
  browse: (params: PaginationParams) => [...handymanKeys.browseAll(), params] as const,
  categories: ['service-categories'] as const,
};

/**
 * Invalidates every request list except browse. Application-changing mutations
 * use this: `useHandymanApplications` already refetches browse when the
 * applications data changes, and invalidating it here too fetched it twice.
 */
function invalidateRequestsExceptBrowse(queryClient: QueryClient) {
  return queryClient.invalidateQueries({
    queryKey: handymanKeys.requests(),
    predicate: (query) => query.queryKey[2] !== 'browse',
  });
}

type QueryOpts<T> = Omit<UseQueryOptions<T, ApiError>, 'queryKey' | 'queryFn'>;

/* -------------------------------------------------------------------------- */
/* Queries                                                                     */
/* -------------------------------------------------------------------------- */

export function useHandymanDashboard(options?: QueryOpts<HandymanDashboard>) {
  return useQuery<HandymanDashboard, ApiError>({
    queryKey: handymanKeys.dashboard(),
    queryFn: () => handymanService.getDashboard(),
    ...options,
  });
}

export function useHandymanProfile(options?: QueryOpts<HandymanProfile>) {
  return useQuery<HandymanProfile, ApiError>({
    queryKey: handymanKeys.profile(),
    queryFn: () => handymanService.getProfile(),
    ...options,
  });
}

export function useServiceCategories(options?: QueryOpts<ServiceCategory[]>) {
  return useQuery<ServiceCategory[], ApiError>({
    queryKey: handymanKeys.categories,
    queryFn: () => handymanService.getCategories(),
    // Categories are a seeded lookup table; refetching them per mount is waste.
    staleTime: 30 * 60 * 1000,
    ...options,
  });
}

export function useHandymanDocuments(options?: QueryOpts<HandymanDocument[]>) {
  return useQuery<HandymanDocument[], ApiError>({
    queryKey: handymanKeys.documents(),
    queryFn: () => handymanService.getDocuments(),
    ...options,
  });
}

/**
 * The handyman's applications, polled every 15s. When a poll changes what they
 * say (an application or its request changed status, e.g. a job reopened after
 * the accepted handyman cancelled), the browse list is refetched too, so it
 * does not lag until the next focus or remount. Unchanged polls cost nothing
 * extra: structural sharing keeps `data` referentially stable.
 */
export function useHandymanApplications(options?: QueryOpts<HandymanApplication[]>) {
  const queryClient = useQueryClient();
  const query = useQuery<HandymanApplication[], ApiError>({
    queryKey: handymanKeys.applications(),
    queryFn: () => handymanService.getApplications(),
    refetchInterval: 15_000,
    ...options,
  });

  const previous = useRef<HandymanApplication[] | undefined>(undefined);
  useEffect(() => {
    const before = previous.current;
    previous.current = query.data;
    // Skip the first load: the browse list is being fetched alongside it.
    if (before && query.data && before !== query.data) {
      queryClient.invalidateQueries({ queryKey: handymanKeys.browseAll() });
    }
  }, [query.data, queryClient]);

  return query;
}

/** Jobs already assigned to this handyman. Pass `filter` to page the tabs server-side. */
export function useAssignedRequests(
  params: AssignedRequestParams = {},
  options?: QueryOpts<PaginatedResponse<ServiceRequest>>
) {
  return useQuery<PaginatedResponse<ServiceRequest>, ApiError>({
    queryKey: handymanKeys.assigned(params),
    queryFn: () => handymanService.getAssignedRequests(params),
    ...options,
  });
}

/**
 * The open-job pool. Verified handymen only — the API answers 403 otherwise,
 * so callers should gate this with `enabled` on the verification status.
 */
export function useBrowseRequests(
  params: PaginationParams = {},
  options?: QueryOpts<PaginatedResponse<ServiceRequest>>
) {
  return useQuery<PaginatedResponse<ServiceRequest>, ApiError>({
    queryKey: handymanKeys.browse(params),
    queryFn: () => handymanService.browseRequests(params),
    retry: false,
    ...options,
  });
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Id of the account the session belongs to. The token's user id comes first so
 * ownership is known even while /users/me is pending or failed; the cached
 * account is the fallback for a token that carries no readable id.
 */
function cachedUserId(queryClient: QueryClient): string | undefined {
  return getSessionUserId() ?? queryClient.getQueryData<User>(userKeys.me)?.id;
}

/**
 * True while the session still belongs to `owner`. The token alone is not
 * enough: a refresh started by the outgoing account can reinstall its token
 * after a successor signed in, so a cached account that names someone else
 * also vetoes the write.
 */
function ownsProfileCache(queryClient: QueryClient, owner?: string): boolean {
  if (!owner || cachedUserId(queryClient) !== owner) return false;
  const cached = queryClient.getQueryData<User>(userKeys.me)?.id;
  return cached === undefined || cached === owner;
}

/**
 * Writes a PATCH/complete response into the cached profile before the refetch
 * lands, so an editor mounted in that window shows the saved values and the
 * next save sees the confirmed status. The responses omit `user` and
 * `documents`, so merge rather than replace, but only into a cached profile
 * with the same `userId` as the saved record. The API returns `categories` only
 * when the request carried `categoryIds`. A response that carries them is
 * authoritative, an empty list included: the server says there are none. Only
 * when the response omits them are the accepted input's `categoryIds` merged
 * instead (categories derived from what is already cached), so a remounted
 * editor never reverts to the old set.
 */
function mergeSavedProfile(
  queryClient: QueryClient,
  saved: HandymanProfile,
  input?: { categoryIds?: string[] }
) {
  if (!saved) return;
  const { categories, categoryIds, ...rest } = saved;
  queryClient.setQueryData<HandymanProfile>(handymanKeys.profile(), (old) => {
    // No cached profile (initial GET failed): record the saved one so the
    // confirmed status survives even if the invalidation GET also fails.
    // Same for a cached profile that is not this record's: the key is shared
    // by every account, so the tab can still hold the previous account's
    // profile, and its `user` and `documents` must not be carried over.
    if (!old || old.userId !== saved.userId) return saved;
    if (categories) {
      const ids = categoryIds ?? categories.map((category) => category.id);
      return { ...old, ...rest, categories, categoryIds: ids };
    }
    const accepted = input?.categoryIds;
    if (accepted?.length) {
      const known = [
        ...(old.categories ?? []),
        ...(queryClient.getQueryData<ServiceCategory[]>(handymanKeys.categories) ?? []),
      ];
      return {
        ...old,
        ...rest,
        categoryIds: accepted,
        categories: accepted
          .map((id) => known.find((category) => category.id === id))
          .filter((category): category is ServiceCategory => Boolean(category)),
      };
    }
    return { ...old, ...rest };
  });
}

/**
 * Profile saves can resolve after sign-out/sign-in. Capture the signed-in user
 * when the save starts and only write to or invalidate the cache if that
 * account still owns it, so two accounts' data never mix in one browser session.
 */
function useProfileSave<TVars extends { categoryIds?: string[] }>(
  mutationFn: (data: TVars) => Promise<HandymanProfile>
) {
  const queryClient = useQueryClient();
  return useMutation<HandymanProfile, ApiError, TVars, { userId?: string }>({
    mutationFn,
    onMutate: () => ({ userId: cachedUserId(queryClient) }),
    onSuccess: (saved, vars, context) => {
      // A save that no longer owns the session touches nothing: an invalidation
      // would refetch under whatever token is installed now, and a refresh by
      // the outgoing account can have reinstalled its token over the successor.
      if (!ownsProfileCache(queryClient, context?.userId)) return;
      mergeSavedProfile(queryClient, saved, vars);
      queryClient.invalidateQueries({ queryKey: handymanKeys.profile() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    },
  });
}

export function useUpdateProfile() {
  return useProfileSave<UpdateProfilePayload>((data) => handymanService.updateProfile(data));
}

export function useCompleteProfile() {
  return useProfileSave<CompleteProfilePayload>((data) => handymanService.completeProfile(data));
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation<HandymanDocument, ApiError, UploadDocumentPayload>({
    mutationFn: (data) => handymanService.uploadDocument(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.documents() });
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: (id) => handymanService.deleteDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.documents() });
    },
  });
}

export function useSubmitDocuments() {
  const queryClient = useQueryClient();
  return useMutation<HandymanProfile, ApiError, void>({
    mutationFn: () => handymanService.submitDocuments(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.profile() });
      // Verification status gates the whole dashboard, so refresh it too.
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.documents() });
    },
  });
}

/** "Accept" on a browsed job: files an application the customer then accepts. */
export function useApplyToRequest() {
  const queryClient = useQueryClient();
  return useMutation<
    HandymanApplication,
    ApiError,
    { id: string; data?: ApplyPayload }
  >({
    mutationFn: ({ id, data }) => handymanService.applyToRequest(id, data),
    onSuccess: (application) => {
      queryClient.setQueryData<HandymanApplication[]>(
        handymanKeys.applications(),
        (current) => [
          ...(current ?? []).filter(
            (existing) => existing.serviceRequestId !== application.serviceRequestId
          ),
          application
        ]
      );
      queryClient.invalidateQueries({ queryKey: handymanKeys.applications() });
      invalidateRequestsExceptBrowse(queryClient);
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    },
  });
}

export function useStartRequest() {
  const queryClient = useQueryClient();
  return useMutation<ServiceRequest, ApiError, string>({
    mutationFn: (id) => handymanService.startRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.requests() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    },
  });
}

export function useCompleteRequest() {
  const queryClient = useQueryClient();
  return useMutation<ServiceRequest, ApiError, string>({
    mutationFn: (id) => handymanService.completeRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.requests() });
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    },
  });
}

/** Backs out of an ASSIGNED job; it goes back to the open pool. */
export function useCancelAssignedRequest() {
  const queryClient = useQueryClient();
  return useMutation<ServiceRequest, ApiError, string>({
    mutationFn: (id) => handymanService.cancelAssignedRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.applications() });
      invalidateRequestsExceptBrowse(queryClient);
      queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    },
  });
}

/** Takes back a PENDING application. Takes the application id, not the request id. */
export function useWithdrawApplication() {
  const queryClient = useQueryClient();
  return useMutation<HandymanApplication, ApiError, string>({
    mutationFn: (applicationId) => handymanService.withdrawApplication(applicationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: handymanKeys.applications() });
      invalidateRequestsExceptBrowse(queryClient);
    },
  });
}
