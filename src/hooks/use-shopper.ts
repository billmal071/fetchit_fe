'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { shopperService } from '@/lib/shopper';
import type { ApiError } from '@/lib/api-client';
import type { PaginatedResponse } from '@/types/api';
import type {
  Advance,
  AdvanceEligibility,
  ConfirmHandoffPayload,
  ExtraService,
  OfferListParams,
  OrderItem,
  OrderListParams,
  Payout,
  PendingApproval,
  RequestAdvancePayload,
  RequestFeedParams,
  RequestPriceChangePayload,
  RequestSubstitutionPayload,
  ShopperDashboard,
  ShopperEarnings,
  ShopperNotification,
  ShopperOffer,
  ShopperOrder,
  ShopperOrderEvent,
  ShopperOnboardingPayload,
  ShopperProfile,
  ShoppingCategory,
  ShoppingLocation,
  ShoppingRequest,
  SubmitOfferPayload,
  UpdateOrderItemPayload,
  UploadReceiptPayload,
  WalletTransaction,
} from '@/types/shopper';

/** Single source of truth for cache keys, so invalidation stays honest. */
export const shopperKeys = {
  all: ['shopper'] as const,
  dashboard: () => [...shopperKeys.all, 'dashboard'] as const,
  profile: () => [...shopperKeys.all, 'profile'] as const,
  categories: () => [...shopperKeys.all, 'categories'] as const,
  locations: () => [...shopperKeys.all, 'locations'] as const,
  services: () => [...shopperKeys.all, 'services'] as const,
  notifications: () => [...shopperKeys.all, 'notifications'] as const,
  requests: () => [...shopperKeys.all, 'requests'] as const,
  requestList: (params: RequestFeedParams) => [...shopperKeys.requests(), params] as const,
  request: (id: string) => [...shopperKeys.requests(), id] as const,
  offers: () => [...shopperKeys.all, 'offers'] as const,
  offerList: (params: OfferListParams) => [...shopperKeys.offers(), params] as const,
  offer: (id: string) => [...shopperKeys.offers(), id] as const,
  orders: () => [...shopperKeys.all, 'orders'] as const,
  orderList: (params: OrderListParams) => [...shopperKeys.orders(), params] as const,
  order: (id: string) => [...shopperKeys.orders(), id] as const,
  orderEvents: (id: string) => [...shopperKeys.order(id), 'events'] as const,
  orderApprovals: (id: string) => [...shopperKeys.order(id), 'approvals'] as const,
  earnings: () => [...shopperKeys.all, 'earnings'] as const,
  walletTransactions: () => [...shopperKeys.all, 'wallet', 'transactions'] as const,
  payouts: () => [...shopperKeys.all, 'payouts'] as const,
  advanceEligibility: () => [...shopperKeys.all, 'advance', 'eligibility'] as const,
};

type QueryOpts<T> = Omit<UseQueryOptions<T, ApiError>, 'queryKey' | 'queryFn'>;

/* -------------------------------------------------------------------------- */
/* Queries                                                                     */
/* -------------------------------------------------------------------------- */

export function useShopperDashboard(options?: QueryOpts<ShopperDashboard>) {
  return useQuery<ShopperDashboard, ApiError>({
    queryKey: shopperKeys.dashboard(),
    queryFn: () => shopperService.getDashboard(),
    ...options,
  });
}

export function useShopperProfile(options?: QueryOpts<ShopperProfile>) {
  return useQuery<ShopperProfile, ApiError>({
    queryKey: shopperKeys.profile(),
    queryFn: () => shopperService.getProfile(),
    ...options,
  });
}

export function useShoppingCategories(options?: QueryOpts<ShoppingCategory[]>) {
  return useQuery<ShoppingCategory[], ApiError>({
    queryKey: shopperKeys.categories(),
    queryFn: () => shopperService.getCategories(),
    staleTime: 30 * 60 * 1000,
    ...options,
  });
}

export function useShoppingLocations(options?: QueryOpts<ShoppingLocation[]>) {
  return useQuery<ShoppingLocation[], ApiError>({
    queryKey: shopperKeys.locations(),
    queryFn: () => shopperService.getLocations(),
    staleTime: 30 * 60 * 1000,
    ...options,
  });
}

export function useExtraServices(options?: QueryOpts<ExtraService[]>) {
  return useQuery<ExtraService[], ApiError>({
    queryKey: shopperKeys.services(),
    queryFn: () => shopperService.getServices(),
    staleTime: 30 * 60 * 1000,
    ...options,
  });
}

export function useShopperNotifications(options?: QueryOpts<ShopperNotification[]>) {
  return useQuery<ShopperNotification[], ApiError>({
    queryKey: shopperKeys.notifications(),
    queryFn: () => shopperService.getNotifications(),
    ...options,
  });
}

export function useShoppingRequests(
  params: RequestFeedParams = {},
  options?: QueryOpts<PaginatedResponse<ShoppingRequest>>
) {
  return useQuery<PaginatedResponse<ShoppingRequest>, ApiError>({
    queryKey: shopperKeys.requestList(params),
    queryFn: () => shopperService.getRequests(params),
    ...options,
  });
}

export function useShoppingRequest(id: string, options?: QueryOpts<ShoppingRequest>) {
  return useQuery<ShoppingRequest, ApiError>({
    queryKey: shopperKeys.request(id),
    queryFn: () => shopperService.getRequest(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useShopperOffers(
  params: OfferListParams = {},
  options?: QueryOpts<PaginatedResponse<ShopperOffer>>
) {
  return useQuery<PaginatedResponse<ShopperOffer>, ApiError>({
    queryKey: shopperKeys.offerList(params),
    queryFn: () => shopperService.getOffers(params),
    ...options,
  });
}

export function useShopperOrders(
  params: OrderListParams = {},
  options?: QueryOpts<PaginatedResponse<ShopperOrder>>
) {
  return useQuery<PaginatedResponse<ShopperOrder>, ApiError>({
    queryKey: shopperKeys.orderList(params),
    queryFn: () => shopperService.getOrders(params),
    ...options,
  });
}

export function useShopperOrder(id: string, options?: QueryOpts<ShopperOrder>) {
  return useQuery<ShopperOrder, ApiError>({
    queryKey: shopperKeys.order(id),
    queryFn: () => shopperService.getOrder(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useOrderEvents(id: string, options?: QueryOpts<ShopperOrderEvent[]>) {
  return useQuery<ShopperOrderEvent[], ApiError>({
    queryKey: shopperKeys.orderEvents(id),
    queryFn: () => shopperService.getOrderEvents(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useOrderApprovals(id: string, options?: QueryOpts<PendingApproval[]>) {
  return useQuery<PendingApproval[], ApiError>({
    queryKey: shopperKeys.orderApprovals(id),
    queryFn: () => shopperService.getApprovals(id),
    enabled: Boolean(id),
    ...options,
  });
}

export function useShopperEarnings(options?: QueryOpts<ShopperEarnings>) {
  return useQuery<ShopperEarnings, ApiError>({
    queryKey: shopperKeys.earnings(),
    queryFn: () => shopperService.getEarnings(),
    ...options,
  });
}

export function useWalletTransactions(
  params: { page?: number; limit?: number } = {},
  options?: QueryOpts<PaginatedResponse<WalletTransaction>>
) {
  return useQuery<PaginatedResponse<WalletTransaction>, ApiError>({
    queryKey: [...shopperKeys.walletTransactions(), params],
    queryFn: () => shopperService.getWalletTransactions(params),
    ...options,
  });
}

export function usePayouts(
  params: { page?: number; limit?: number } = {},
  options?: QueryOpts<PaginatedResponse<Payout>>
) {
  return useQuery<PaginatedResponse<Payout>, ApiError>({
    queryKey: [...shopperKeys.payouts(), params],
    queryFn: () => shopperService.getPayouts(params),
    ...options,
  });
}

export function useAdvanceEligibility(options?: QueryOpts<AdvanceEligibility>) {
  return useQuery<AdvanceEligibility, ApiError>({
    queryKey: shopperKeys.advanceEligibility(),
    queryFn: () => shopperService.getAdvanceEligibility(),
    ...options,
  });
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                   */
/* -------------------------------------------------------------------------- */

/** Anything that can move money or state refreshes the order and dashboard. */
function useOrderMutationDefaults() {
  const queryClient = useQueryClient();
  return (orderId?: string) => {
    if (orderId) {
      queryClient.invalidateQueries({ queryKey: shopperKeys.order(orderId) });
    }
    queryClient.invalidateQueries({ queryKey: shopperKeys.orders() });
    queryClient.invalidateQueries({ queryKey: shopperKeys.dashboard() });
  };
}

export function useSubmitOnboarding() {
  const queryClient = useQueryClient();
  return useMutation<ShopperProfile, ApiError, ShopperOnboardingPayload>({
    mutationFn: (data) => shopperService.submitOnboarding(data),
    onSuccess: (profile) => {
      queryClient.setQueryData(shopperKeys.profile(), profile);
      // Account state gates the whole dashboard, so refresh it too.
      queryClient.invalidateQueries({ queryKey: shopperKeys.dashboard() });
    },
  });
}

export function useSetAvailability() {
  const queryClient = useQueryClient();
  return useMutation<ShopperProfile, ApiError, boolean>({
    mutationFn: (isOnline) => shopperService.setAvailability(isOnline),
    onSuccess: (profile) => {
      queryClient.setQueryData(shopperKeys.profile(), profile);
      queryClient.invalidateQueries({ queryKey: shopperKeys.dashboard() });
      // Availability is part of matching, so the feed changes with it.
      queryClient.invalidateQueries({ queryKey: shopperKeys.requests() });
    },
  });
}

export function useSubmitOffer() {
  const queryClient = useQueryClient();
  return useMutation<ShopperOffer, ApiError, { requestId: string; data: SubmitOfferPayload }>({
    mutationFn: ({ requestId, data }) => shopperService.submitOffer(requestId, data),
    onSuccess: (_offer, { requestId }) => {
      queryClient.invalidateQueries({ queryKey: shopperKeys.request(requestId) });
      queryClient.invalidateQueries({ queryKey: shopperKeys.requests() });
      queryClient.invalidateQueries({ queryKey: shopperKeys.offers() });
      queryClient.invalidateQueries({ queryKey: shopperKeys.dashboard() });
    },
  });
}

/**
 * Totals must stay server-calculated, so the bid form asks the API to
 * recompute rather than adding up line items itself.
 */
export function usePreviewOffer() {
  return useMutation<ShopperOffer, ApiError, { requestId: string; data: SubmitOfferPayload }>({
    mutationFn: ({ requestId, data }) => shopperService.previewOffer(requestId, data),
  });
}

export function useWithdrawOffer() {
  const queryClient = useQueryClient();
  return useMutation<ShopperOffer, ApiError, string>({
    mutationFn: (id) => shopperService.withdrawOffer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopperKeys.offers() });
      queryClient.invalidateQueries({ queryKey: shopperKeys.requests() });
    },
  });
}

export function useAcceptOrder() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, string>({
    mutationFn: (id) => shopperService.acceptOrder(id),
    onSuccess: (_order, id) => invalidate(id),
  });
}

export function useStartShopping() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, string>({
    mutationFn: (id) => shopperService.startShopping(id),
    onSuccess: (_order, id) => invalidate(id),
  });
}

export function useUpdateOrderItem() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<
    OrderItem,
    ApiError,
    { orderId: string; itemId: string; data: UpdateOrderItemPayload }
  >({
    mutationFn: ({ orderId, itemId, data }) => shopperService.updateItem(orderId, itemId, data),
    onSuccess: (_item, { orderId }) => invalidate(orderId),
  });
}

export function useRequestPriceChange() {
  const queryClient = useQueryClient();
  const invalidate = useOrderMutationDefaults();
  return useMutation<
    PendingApproval,
    ApiError,
    { orderId: string; itemId: string; data: RequestPriceChangePayload }
  >({
    mutationFn: ({ orderId, itemId, data }) =>
      shopperService.requestPriceChange(orderId, itemId, data),
    onSuccess: (_approval, { orderId }) => {
      invalidate(orderId);
      queryClient.invalidateQueries({ queryKey: shopperKeys.orderApprovals(orderId) });
    },
  });
}

export function useRequestSubstitution() {
  const queryClient = useQueryClient();
  const invalidate = useOrderMutationDefaults();
  return useMutation<
    PendingApproval,
    ApiError,
    { orderId: string; itemId: string; data: RequestSubstitutionPayload }
  >({
    mutationFn: ({ orderId, itemId, data }) =>
      shopperService.requestSubstitution(orderId, itemId, data),
    onSuccess: (_approval, { orderId }) => {
      invalidate(orderId);
      queryClient.invalidateQueries({ queryKey: shopperKeys.orderApprovals(orderId) });
    },
  });
}

export function useCompleteExtraService() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, { orderId: string; serviceId: string }>({
    mutationFn: ({ orderId, serviceId }) =>
      shopperService.completeExtraService(orderId, serviceId),
    onSuccess: (_order, { orderId }) => invalidate(orderId),
  });
}

export function useUploadReceipt() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, { orderId: string; data: UploadReceiptPayload }>({
    mutationFn: ({ orderId, data }) => shopperService.uploadReceipt(orderId, data),
    onSuccess: (_order, { orderId }) => invalidate(orderId),
  });
}

export function useDeleteReceipt() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<void, ApiError, { orderId: string; receiptId: string }>({
    mutationFn: ({ orderId, receiptId }) => shopperService.deleteReceipt(orderId, receiptId),
    onSuccess: (_void, { orderId }) => invalidate(orderId),
  });
}

export function useCompleteShopping() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, string>({
    mutationFn: (orderId) => shopperService.completeShopping(orderId),
    onSuccess: (_order, orderId) => invalidate(orderId),
  });
}

export function useMarkReadyForHandoff() {
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, string>({
    mutationFn: (orderId) => shopperService.markReadyForHandoff(orderId),
    onSuccess: (_order, orderId) => invalidate(orderId),
  });
}

export function useConfirmHandoff() {
  const queryClient = useQueryClient();
  const invalidate = useOrderMutationDefaults();
  return useMutation<ShopperOrder, ApiError, { orderId: string; data?: ConfirmHandoffPayload }>({
    mutationFn: ({ orderId, data }) => shopperService.confirmHandoff(orderId, data),
    onSuccess: (_order, { orderId }) => {
      invalidate(orderId);
      // Completion releases earnings, so the money views are stale too.
      queryClient.invalidateQueries({ queryKey: shopperKeys.earnings() });
      queryClient.invalidateQueries({ queryKey: shopperKeys.walletTransactions() });
    },
  });
}

export function useRequestAdvance() {
  const queryClient = useQueryClient();
  return useMutation<Advance, ApiError, RequestAdvancePayload>({
    mutationFn: (data) => shopperService.requestAdvance(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopperKeys.advanceEligibility() });
      queryClient.invalidateQueries({ queryKey: shopperKeys.walletTransactions() });
    },
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, string>({
    mutationFn: (id) => shopperService.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shopperKeys.notifications() });
    },
  });
}
