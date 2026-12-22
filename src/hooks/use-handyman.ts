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
import { readSessionIdentity } from '@/lib/session-identity';
import type { ApiError } from '@/lib/api-client';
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

/** Fields the PATCH/complete responses carry that the profile editor and page gate read. */
const PROFILE_RESPONSE_FIELDS = [
  'verificationStatus',
  'rejectionReason',
  'bio',
  'location',
  'latitude',
  'longitude',
  'hourlyRate',
  'yearsOfExperience',
  'categoryIds',
  'categories',
  'updatedAt',
] as const satisfies readonly (keyof HandymanProfile)[];

/**
 * Write a PATCH/complete response into the profile cache right away. The response omits
 * `user`/`documents`, so it is merged over the cached profile (never replaces it), and only
 * fields the response actually carries are applied. With nothing cached, the returned row
 * becomes the entry. This keeps the editor's seed and the POST-vs-PATCH gate current even if the
 * follow-up GET is slow or fails; the invalidation then fills in the rest.
 */
async function applyProfileResponse(
  queryClient: QueryClient,
  returned: HandymanProfile,
  started: ProfileMutationContext | undefined
) {
  const startedWithProfileId = started?.profileId;
  // First layer: the signed-in identity. Cached ids can be absent right after an account
  // switch (empty cache), so they cannot tell whose response this is; the token subject can.
  // A different session means this response is not ours to write: only refetch.
  if (started && started.sessionId !== readSessionIdentity()) {
    queryClient.invalidateQueries({ queryKey: handymanKeys.profile() });
    queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
    return;
  }

  const cachedId = () => queryClient.getQueryData<HandymanProfile>(handymanKeys.profile())?.id;
  // The mutation belongs to the account it started under. If the cache now holds (or the
  // response carries) another handyman's profile, the user switched accounts mid-flight: leave
  // the successor's read and cache alone and let the refetch below sort it out.
  const belongsToCurrentCache = () => {
    const current = cachedId();
    if (startedWithProfileId && returned.id && returned.id !== startedWithProfileId) return false;
    if (current && returned.id && current !== returned.id) return false;
    if (startedWithProfileId && current && current !== startedWithProfileId) return false;
    return true;
  };

  if (belongsToCurrentCache()) {
    // A GET already in flight predates this write and would overwrite it with old values.
    await queryClient.cancelQueries({ queryKey: handymanKeys.profile() });
    // Re-check after the await: the account may have switched while cancelling.
    if (belongsToCurrentCache() && started?.sessionId === readSessionIdentity()) {
      queryClient.setQueryData<HandymanProfile>(handymanKeys.profile(), (cached) => {
        if (!cached) return returned;
        const patch: Partial<HandymanProfile> = {};
        for (const key of PROFILE_RESPONSE_FIELDS) {
          if (returned[key] !== undefined) Object.assign(patch, { [key]: returned[key] });
        }
        return { ...cached, ...patch };
      });
    }
  }
  queryClient.invalidateQueries({ queryKey: handymanKeys.profile() });
  queryClient.invalidateQueries({ queryKey: handymanKeys.dashboard() });
}

type ProfileMutationContext = { sessionId: string | null; profileId: string | undefined };

const captureProfileContext = (queryClient: QueryClient): ProfileMutationContext => ({
  sessionId: readSessionIdentity(),
  profileId: queryClient.getQueryData<HandymanProfile>(handymanKeys.profile())?.id,
});

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation<HandymanProfile, ApiError, UpdateProfilePayload, ProfileMutationContext>({
    mutationFn: (data) => handymanService.updateProfile(data),
    onMutate: () => captureProfileContext(queryClient),
    onSuccess: (profile, _vars, context) => applyProfileResponse(queryClient, profile, context),
  });
}

export function useCompleteProfile() {
  const queryClient = useQueryClient();
  return useMutation<HandymanProfile, ApiError, CompleteProfilePayload, ProfileMutationContext>({
    mutationFn: (data) => handymanService.completeProfile(data),
    onMutate: () => captureProfileContext(queryClient),
    onSuccess: (profile, _vars, context) => applyProfileResponse(queryClient, profile, context),
  });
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
