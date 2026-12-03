import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type { ShoppingConfig, UpdateShoppingConfigPayload } from '@/types/shopping-config';

const BASE = '/admin/shopping-config';

/** `/admin/shopping-config` — ADMIN only (403 otherwise). */
export const adminShoppingConfigService = {
  async get(): Promise<ShoppingConfig> {
    const response = await apiClient.get<ApiSuccessResponse<ShoppingConfig>>(BASE, { auth: true });
    return response.data;
  },

  /**
   * PATCH with only the changed fields and `expectedUpdatedAt`, the version they were made
   * against. 400 on unknown/ill-typed fields, 422 when min > max, 409 SHOPPING_CONFIG_STALE
   * when the config changed since `expectedUpdatedAt` (nothing is written).
   */
  async update(payload: UpdateShoppingConfigPayload): Promise<ShoppingConfig> {
    const response = await apiClient.patch<ApiSuccessResponse<ShoppingConfig>>(BASE, payload, {
      auth: true,
    });
    return response.data;
  },
};
