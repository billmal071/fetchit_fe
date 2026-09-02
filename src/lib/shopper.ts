import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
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

/**
 * Personal Shopper service layer.
 *
 * ⚠ None of these endpoints exist on the API yet. Every call here will 404
 * until the backend ships — see `docs/personal-shopper-backend.md` for the
 * specification each one is written against. The paths follow the same
 * `/api/v1` base and bearer-auth convention as the handyman routes, so no
 * client changes are needed once they land.
 */

/** Drops undefined entries and stringifies the rest for `URLSearchParams`. */
function toQuery(params: Record<string, string | number | undefined>): Record<string, string> {
  return Object.entries(params).reduce<Record<string, string>>((acc, [key, value]) => {
    if (value !== undefined && value !== '') acc[key] = String(value);
    return acc;
  }, {});
}

export const shopperService = {
  /* ---------------------------------------------------------------------- */
  /* Dashboard & profile                                                     */
  /* ---------------------------------------------------------------------- */

  /** GET /shopper/dashboard */
  async getDashboard(): Promise<ShopperDashboard> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperDashboard>>(
      '/shopper/dashboard',
      { auth: true }
    );
    return response.data;
  },

  /** GET /shopper/profile */
  async getProfile(): Promise<ShopperProfile> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperProfile>>(
      '/shopper/profile',
      { auth: true }
    );
    return response.data;
  },

  /**
   * POST /shopper/onboarding — submits the application for review.
   * Moves the account to VERIFICATION_PENDING; approval is a backend/admin
   * decision, so the shopper stays restricted until it lands.
   */
  async submitOnboarding(data: ShopperOnboardingPayload): Promise<ShopperProfile> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperProfile>>(
      '/shopper/onboarding',
      data,
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /shopper/profile */
  async updateProfile(data: Partial<ShopperProfile>): Promise<ShopperProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<ShopperProfile>>(
      '/shopper/profile',
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * PATCH /shopper/availability — the dashboard's online/offline toggle.
   * Server-owned so matching can trust it.
   */
  async setAvailability(isOnline: boolean): Promise<ShopperProfile> {
    const response = await apiClient.patch<ApiSuccessResponse<ShopperProfile>>(
      '/shopper/availability',
      { isOnline },
      { auth: true }
    );
    return response.data;
  },

  /* ---------------------------------------------------------------------- */
  /* Reference data                                                          */
  /* ---------------------------------------------------------------------- */

  /** GET /shopper/categories */
  async getCategories(): Promise<ShoppingCategory[]> {
    const response = await apiClient.get<ApiSuccessResponse<ShoppingCategory[]>>(
      '/shopper/categories'
    );
    return response.data ?? [];
  },

  /** GET /shopper/locations */
  async getLocations(): Promise<ShoppingLocation[]> {
    const response = await apiClient.get<ApiSuccessResponse<ShoppingLocation[]>>(
      '/shopper/locations'
    );
    return response.data ?? [];
  },

  /** GET /shopper/services */
  async getServices(): Promise<ExtraService[]> {
    const response = await apiClient.get<ApiSuccessResponse<ExtraService[]>>(
      '/shopper/services'
    );
    return response.data ?? [];
  },

  /* ---------------------------------------------------------------------- */
  /* Request marketplace & bidding                                           */
  /* ---------------------------------------------------------------------- */

  /**
   * GET /shopper/requests — the matched feed.
   * Matching (location, categories, availability, eligibility) is entirely
   * server-side; the client never filters for eligibility itself.
   */
  async getRequests(params: RequestFeedParams = {}): Promise<PaginatedResponse<ShoppingRequest>> {
    return apiClient.get<PaginatedResponse<ShoppingRequest>>('/shopper/requests', {
      auth: true,
      params: toQuery({
        page: params.page,
        limit: params.limit,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        locationId: params.locationId,
        categoryId: params.categoryId,
      }),
    });
  },

  /** GET /shopper/requests/:id — includes the full shopping list. */
  async getRequest(id: string): Promise<ShoppingRequest> {
    const response = await apiClient.get<ApiSuccessResponse<ShoppingRequest>>(
      `/shopper/requests/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /**
   * POST /shopper/requests/:id/offers — submit a bid.
   * Only line inputs are sent; the backend returns every derived total.
   */
  async submitOffer(id: string, data: SubmitOfferPayload): Promise<ShopperOffer> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOffer>>(
      `/shopper/requests/${id}/offers`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * POST /shopper/requests/:id/offers/preview — recompute totals without
   * committing, so the bid form can show live figures that are still
   * server-authoritative.
   */
  async previewOffer(id: string, data: SubmitOfferPayload): Promise<ShopperOffer> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOffer>>(
      `/shopper/requests/${id}/offers/preview`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /** GET /shopper/offers */
  async getOffers(params: OfferListParams = {}): Promise<PaginatedResponse<ShopperOffer>> {
    return apiClient.get<PaginatedResponse<ShopperOffer>>('/shopper/offers', {
      auth: true,
      params: toQuery({
        page: params.page,
        limit: params.limit,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        state: params.state,
      }),
    });
  },

  /** GET /shopper/offers/:id */
  async getOffer(id: string): Promise<ShopperOffer> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperOffer>>(
      `/shopper/offers/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /** DELETE /shopper/offers/:id — withdraw a pending offer. */
  async withdrawOffer(id: string): Promise<ShopperOffer> {
    const response = await apiClient.delete<ApiSuccessResponse<ShopperOffer>>(
      `/shopper/offers/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /* ---------------------------------------------------------------------- */
  /* Orders                                                                  */
  /* ---------------------------------------------------------------------- */

  /** GET /shopper/orders */
  async getOrders(params: OrderListParams = {}): Promise<PaginatedResponse<ShopperOrder>> {
    return apiClient.get<PaginatedResponse<ShopperOrder>>('/shopper/orders', {
      auth: true,
      params: toQuery({
        page: params.page,
        limit: params.limit,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        filter: params.filter,
      }),
    });
  },

  /** GET /shopper/orders/:id */
  async getOrder(id: string): Promise<ShopperOrder> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /** GET /shopper/orders/:id/events — the structured audit trail. */
  async getOrderEvents(id: string): Promise<ShopperOrderEvent[]> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperOrderEvent[]>>(
      `/shopper/orders/${id}/events`,
      { auth: true }
    );
    return response.data ?? [];
  },

  /** POST /shopper/orders/:id/accept — shopper accepts the assigned job. */
  async acceptOrder(id: string): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${id}/accept`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/orders/:id/start — transitions to SHOPPING_STARTED. */
  async startShopping(id: string): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${id}/start`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** PATCH /shopper/orders/:id/items/:itemId — found / unavailable / purchased. */
  async updateItem(
    orderId: string,
    itemId: string,
    data: UpdateOrderItemPayload
  ): Promise<OrderItem> {
    const response = await apiClient.patch<ApiSuccessResponse<OrderItem>>(
      `/shopper/orders/${orderId}/items/${itemId}`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /**
   * POST /shopper/orders/:id/items/:itemId/price-change
   * Records the new price and raises a customer approval. The recorded amount
   * is not authoritative until approved.
   */
  async requestPriceChange(
    orderId: string,
    itemId: string,
    data: RequestPriceChangePayload
  ): Promise<PendingApproval> {
    const response = await apiClient.post<ApiSuccessResponse<PendingApproval>>(
      `/shopper/orders/${orderId}/items/${itemId}/price-change`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/orders/:id/items/:itemId/substitution */
  async requestSubstitution(
    orderId: string,
    itemId: string,
    data: RequestSubstitutionPayload
  ): Promise<PendingApproval> {
    const response = await apiClient.post<ApiSuccessResponse<PendingApproval>>(
      `/shopper/orders/${orderId}/items/${itemId}/substitution`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /** GET /shopper/orders/:id/approvals — what is blocking progress. */
  async getApprovals(orderId: string): Promise<PendingApproval[]> {
    const response = await apiClient.get<ApiSuccessResponse<PendingApproval[]>>(
      `/shopper/orders/${orderId}/approvals`,
      { auth: true }
    );
    return response.data ?? [];
  },

  /** POST /shopper/orders/:id/services/:serviceId/complete */
  async completeExtraService(orderId: string, serviceId: string): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${orderId}/services/${serviceId}/complete`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/orders/:id/receipts — registers an already-hosted file. */
  async uploadReceipt(orderId: string, data: UploadReceiptPayload): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${orderId}/receipts`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /** DELETE /shopper/orders/:id/receipts/:receiptId */
  async deleteReceipt(orderId: string, receiptId: string): Promise<void> {
    await apiClient.delete<ApiSuccessResponse<null>>(
      `/shopper/orders/${orderId}/receipts/${receiptId}`,
      { auth: true }
    );
  },

  /** POST /shopper/orders/:id/complete-shopping — submits the purchase summary. */
  async completeShopping(orderId: string): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${orderId}/complete-shopping`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/orders/:id/ready-for-handoff */
  async markReadyForHandoff(orderId: string): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${orderId}/ready-for-handoff`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/orders/:id/handoff */
  async confirmHandoff(orderId: string, data: ConfirmHandoffPayload = {}): Promise<ShopperOrder> {
    const response = await apiClient.post<ApiSuccessResponse<ShopperOrder>>(
      `/shopper/orders/${orderId}/handoff`,
      data,
      { auth: true }
    );
    return response.data;
  },

  /* ---------------------------------------------------------------------- */
  /* Money — contracts ready ahead of their screens                          */
  /* ---------------------------------------------------------------------- */

  /** GET /shopper/earnings */
  async getEarnings(): Promise<ShopperEarnings> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperEarnings>>(
      '/shopper/earnings',
      { auth: true }
    );
    return response.data;
  },

  /** GET /shopper/wallet/transactions */
  async getWalletTransactions(
    params: { page?: number; limit?: number } = {}
  ): Promise<PaginatedResponse<WalletTransaction>> {
    return apiClient.get<PaginatedResponse<WalletTransaction>>('/shopper/wallet/transactions', {
      auth: true,
      params: toQuery({ page: params.page, limit: params.limit }),
    });
  },

  /** GET /shopper/payouts */
  async getPayouts(
    params: { page?: number; limit?: number } = {}
  ): Promise<PaginatedResponse<Payout>> {
    return apiClient.get<PaginatedResponse<Payout>>('/shopper/payouts', {
      auth: true,
      params: toQuery({ page: params.page, limit: params.limit }),
    });
  },

  /** GET /shopper/advance/eligibility — thresholds stay server-side. */
  async getAdvanceEligibility(): Promise<AdvanceEligibility> {
    const response = await apiClient.get<ApiSuccessResponse<AdvanceEligibility>>(
      '/shopper/advance/eligibility',
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopper/advance/request */
  async requestAdvance(data: RequestAdvancePayload): Promise<Advance> {
    const response = await apiClient.post<ApiSuccessResponse<Advance>>(
      '/shopper/advance/request',
      data,
      { auth: true }
    );
    return response.data;
  },

  /* ---------------------------------------------------------------------- */
  /* Notifications                                                           */
  /* ---------------------------------------------------------------------- */

  /** GET /shopper/notifications */
  async getNotifications(): Promise<ShopperNotification[]> {
    const response = await apiClient.get<ApiSuccessResponse<ShopperNotification[]>>(
      '/shopper/notifications',
      { auth: true }
    );
    return response.data ?? [];
  },

  /** PATCH /shopper/notifications/:id/read */
  async markNotificationRead(id: string): Promise<void> {
    await apiClient.patch<ApiSuccessResponse<null>>(
      `/shopper/notifications/${id}/read`,
      undefined,
      { auth: true }
    );
  },
};
