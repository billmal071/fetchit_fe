'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerService } from '@/lib/customer';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateServiceRequestPayload,
  CustomerApplication,
  CustomerRequestParams,
  CustomerServiceRequest,
  UpdateServiceRequestPayload,
} from '@/types/customer';

/** Single source of truth for cache keys, so invalidation stays honest. */
export const customerKeys = {
  all: ['customer'] as const,
  requests: () => [...customerKeys.all, 'requests'] as const,
  requestList: (params: CustomerRequestParams) => [...customerKeys.requests(), 'list', params] as const,
  request: (id: string) => [...customerKeys.requests(), 'detail', id] as const,
  applications: (id: string) => [...customerKeys.request(id), 'applications'] as const,
};

/* -------------------------------------------------------------------------- */
/* Queries                                                                     */
/* -------------------------------------------------------------------------- */

export function useCustomerRequests(params: CustomerRequestParams = {}) {
  return useQuery<PaginatedResponse<CustomerServiceRequest>, ApiError>({
    queryKey: customerKeys.requestList(params),
    queryFn: () => customerService.listRequests(params),
  });
}

/**
 * Count of requests in one status, read from `meta.total` with `limit: 1`.
 * There is no customer stats endpoint yet, so the dashboard builds its
 * overview from these.
 */
export function useCustomerRequestCount(status: CustomerRequestParams['status']) {
  return useQuery<PaginatedResponse<CustomerServiceRequest>, ApiError, number>({
    queryKey: customerKeys.requestList({ status, limit: 1 }),
    queryFn: () => customerService.listRequests({ status, limit: 1 }),
    select: (response) => response.meta?.total ?? response.data.length,
  });
}

export function useCustomerRequest(id: string) {
  return useQuery<CustomerServiceRequest, ApiError>({
    queryKey: customerKeys.request(id),
    queryFn: () => customerService.getRequest(id),
    enabled: Boolean(id),
  });
}

export function useRequestApplications(id: string, enabled = true) {
  return useQuery<CustomerApplication[], ApiError>({
    queryKey: customerKeys.applications(id),
    queryFn: () => customerService.getApplications(id),
    enabled: Boolean(id) && enabled,
  });
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Every mutation can change a request's status, which moves it between list
 * filters and dashboard counts — so they all invalidate the whole subtree.
 */
function useInvalidateRequests() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: customerKeys.requests() });
}

export function useCreateRequest() {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerServiceRequest, ApiError, CreateServiceRequestPayload>({
    mutationFn: (data) => customerService.createRequest(data),
    onSuccess: invalidate,
  });
}

export function useUpdateRequest(id: string) {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerServiceRequest, ApiError, UpdateServiceRequestPayload>({
    mutationFn: (data) => customerService.updateRequest(id, data),
    onSuccess: invalidate,
  });
}

export function useCancelRequest(id: string) {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerServiceRequest, ApiError, void>({
    mutationFn: () => customerService.cancelRequest(id),
    onSuccess: invalidate,
  });
}

export function useAcceptApplication(requestId: string) {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerServiceRequest, ApiError, string>({
    mutationFn: (appId) => customerService.acceptApplication(requestId, appId),
    onSuccess: invalidate,
  });
}

export function useRejectApplication(requestId: string) {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerApplication, ApiError, string>({
    mutationFn: (appId) => customerService.rejectApplication(requestId, appId),
    onSuccess: invalidate,
  });
}

export function useConfirmCompletion(id: string) {
  const invalidate = useInvalidateRequests();
  return useMutation<CustomerServiceRequest, ApiError, void>({
    mutationFn: () => customerService.confirmCompletion(id),
    onSuccess: invalidate,
  });
}
