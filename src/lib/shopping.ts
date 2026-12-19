import { apiClient, ApiError } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse } from '@/types/api';
import type {
  CreateShoppingRequestPayload,
  CustomerShoppingOrder,
  CustomerShoppingRequest,
  CustomerShoppingRequestDetail,
  ShoppingRequestParams,
} from '@/types/shopping';

/** The API's page-size ceiling. */
const ORDER_LOOKUP_LIMIT = 100;

/**
 * Ids can come from the address bar, and `new URL` resolves dots and slashes, so
 * an unescaped one could reach another endpoint. Encoding leaves dots alone.
 */
function pathId(id: string): string {
  if (/^\.*$/.test(id)) throw new ApiError('Not found', 404);
  return encodeURIComponent(id);
}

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
      `/shopping-requests/${pathId(id)}`,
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
      `/shopping-requests/${pathId(id)}`,
      { auth: true }
    );
    return response.data;
  },

  /** POST /shopping-requests/:id/offers/:offerId/accept: creates an unpaid order. */
  async acceptOffer(requestId: string, offerId: string): Promise<CustomerShoppingOrder> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerShoppingOrder>>(
      `/shopping-requests/${pathId(requestId)}/offers/${pathId(offerId)}/accept`,
      undefined,
      { auth: true }
    );
    return response.data;
  },

  /**
   * The order made from a request, or null. The request carries no order id yet,
   * so this looks through every page of the active orders, then the completed ones.
   */
  async getOrderForRequest(requestId: string): Promise<CustomerShoppingOrder | null> {
    for (const filter of ['active', 'completed']) {
      let page = 1;
      let totalPages = 1;
      do {
        const response = await apiClient.get<PaginatedResponse<CustomerShoppingOrder>>(
          '/shopping-orders',
          { auth: true, params: { filter, limit: String(ORDER_LOOKUP_LIMIT), page: String(page) } }
        );
        const order = (response.data ?? []).find((item) => item.requestId === requestId);
        if (order) return order;
        totalPages = response.meta?.totalPages ?? 1;
        page += 1;
      } while (page <= totalPages);
    }
    return null;
  },

  /** POST /shopping-orders/:id/cancel: only before the shopper accepts; the request reopens. */
  async cancelOrder(id: string): Promise<CustomerShoppingOrder> {
    const response = await apiClient.post<ApiSuccessResponse<CustomerShoppingOrder>>(
      `/shopping-orders/${pathId(id)}/cancel`,
      {},
      { auth: true }
    );
    return response.data;
  },
};
