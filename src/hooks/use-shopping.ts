'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shoppingService } from '@/lib/shopping';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateShoppingRequestPayload,
  CustomerShoppingOrder,
  CustomerShoppingRequest,
  CustomerShoppingRequestDetail,
  ShoppingRequestParams,
} from '@/types/shopping';

/** Offers arrive within minutes of posting, so an open screen checks for them. */
const LIVE_REFRESH_MS = 30_000;

export const shoppingKeys = {
  all: ['shopping'] as const,
  list: (params: ShoppingRequestParams) => [...shoppingKeys.all, 'list', params] as const,
  detail: (id: string) => [...shoppingKeys.all, 'detail', id] as const,
  order: (requestId: string) => [...shoppingKeys.all, 'order', requestId] as const,
};

export function useCustomerShoppingRequests(params: ShoppingRequestParams = {}) {
  return useQuery<PaginatedResponse<CustomerShoppingRequest>, ApiError>({
    queryKey: shoppingKeys.list(params),
    queryFn: () => shoppingService.list(params),
  });
}

export function useCustomerShoppingRequest(id: string) {
  return useQuery<CustomerShoppingRequestDetail, ApiError>({
    queryKey: shoppingKeys.detail(id),
    queryFn: () => shoppingService.get(id),
    enabled: Boolean(id),
    // An ASSIGNED request can reopen if the shopper doesn't accept in time.
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'OPEN' || status === 'ASSIGNED' ? LIVE_REFRESH_MS : false;
    },
  });
}

export function useShoppingOrderForRequest(requestId: string) {
  return useQuery<CustomerShoppingOrder | null, ApiError>({
    queryKey: shoppingKeys.order(requestId),
    queryFn: () => shoppingService.getOrderForRequest(requestId),
    refetchInterval: (query) => {
      const state = query.state.data?.state;
      return state === 'COMPLETED' || state === 'CANCELLED' ? false : LIVE_REFRESH_MS;
    },
  });
}

/** Refreshes after failures too: a 409 means what's on screen is out of date. */
function useRefreshShopping() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: shoppingKeys.all });
}

export function useCreateShoppingRequest() {
  const refresh = useRefreshShopping();
  return useMutation<CustomerShoppingRequest, ApiError, CreateShoppingRequestPayload>({
    mutationFn: (data) => shoppingService.create(data),
    onSuccess: refresh,
  });
}

export function useCancelShoppingRequest(id: string) {
  const refresh = useRefreshShopping();
  return useMutation<CustomerShoppingRequest, ApiError, void>({
    mutationFn: () => shoppingService.cancel(id),
    onSettled: refresh,
  });
}

export function useAcceptShoppingOffer(requestId: string) {
  const refresh = useRefreshShopping();
  return useMutation<CustomerShoppingOrder, ApiError, string>({
    mutationFn: (offerId) => shoppingService.acceptOffer(requestId, offerId),
    onSettled: refresh,
  });
}

export function useCancelShoppingOrder() {
  const refresh = useRefreshShopping();
  return useMutation<CustomerShoppingOrder, ApiError, string>({
    mutationFn: (orderId) => shoppingService.cancelOrder(orderId),
    onSettled: refresh,
  });
}
