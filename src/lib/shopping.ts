import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateShoppingRequestPayload,
  CustomerShoppingOrder,
  CustomerShoppingRequest,
  CustomerShoppingRequestDetail,
  ShoppingRequestParams,
} from '@/types/shopping';

/** The API's page-size ceiling is 100; one customer won't have more live orders than this. */
const ORDER_LOOKUP_LIMIT = 50;

/**
 * `/shopping-requests` and `/shopping-orders`: CUSTOMER only. Behind the
 * `shopper_marketplace` and `shopper_orders` flags (404 FEATURE_DISABLED when off).
 */
export const shoppingService = {
  /** GET /shopping-requests: the caller's own, newest first. */
  async list(
    params: ShoppingRequestParams = {}
  ): Promise<PaginatedResponse<CustomerShoppingRequest>> {
    const query: Record<string, string> = {};
    if (params.status) query.status = params.status;
    if (params.page) query.page = String(params.page);
    if (params.limit) query.limit = String(params.limit);
    return apiClient.get<PaginatedResponse<CustomerShoppingRequest>>('/shopping-requests', {
      auth: true,
      params: query,
    });
  },

  /** GET /shopping-requests/:id, with its offers. */
  async get(id: string): Promise<CustomerShoppingRequestDetail> {
    const response = await apiClient.get<ApiSuccessResponse<CustomerShoppingRequestDetail>>(
      `/shopping-requests/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopping-requests */
  async create(data: CreateShoppingRequestPayload): Promise<CustomerShoppingRequest> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerShoppingRequest>>(
      '/shopping-requests',
      data,
      { auth: true }
    );
    return response.data;
  },

  /** DELETE /shopping-requests/:id: only while OPEN (409 otherwise). */
  async cancel(id: string): Promise<CustomerShoppingRequest> {
    const response = await apiClient.delete<ApiSuccessResponse<CustomerShoppingRequest>>(
      `/shopping-requests/${id}`,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopping-requests/:id/offers/:offerId/accept: creates an unpaid order. */
  async acceptOffer(requestId: string, offerId: string): Promise<CustomerShoppingOrder> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerShoppingOrder>>(
      `/shopping-requests/${requestId}/offers/${offerId}/accept`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /**
   * The order made from a request, or null. The request carries no order id yet,
   * so this looks through the active orders, then the completed ones.
   */
  async getOrderForRequest(requestId: string): Promise<CustomerShoppingOrder | null> {
    for (const filter of ['active', 'completed']) {
      const response = await apiClient.get<PaginatedResponse<CustomerShoppingOrder>>(
        '/shopping-orders',
        { auth: true, params: { filter, limit: String(ORDER_LOOKUP_LIMIT) } }
      );
      const order = (response.data ?? []).find((item) => item.requestId === requestId);
      if (order) return order;
    }
    return null;
  },

  /** POST /shopping-orders/:id/cancel: only before the shopper accepts; the request reopens. */
  async cancelOrder(id: string): Promise<CustomerShoppingOrder> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerShoppingOrder>>(
      `/shopping-orders/${id}/cancel`,
      {},
      { auth: true }
    );
    return response.data;
  },
};
