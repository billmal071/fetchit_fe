import { apiClient } from './api-client';
import type { ApiSuccessResponse } from '@/types/auth';
import type { PaginatedResponse } from '@/types/api';
import type {
  MarkAllReadResult,
  Notification,
  NotificationListParams,
  UnreadCount,
} from '@/types/notifications';

/**
 * In-app notifications, shared by every role. The API scopes every call to the
 * authenticated user.
 */
export const notificationService = {
  /** GET /notifications */
  async list(params: NotificationListParams = {}): Promise<PaginatedResponse<Notification>> {
    const query: Record<string, string> = {};
    if (params.page !== undefined) query.page = String(params.page);
    if (params.limit !== undefined) query.limit = String(params.limit);
    if (params.unreadOnly !== undefined) query.unreadOnly = String(params.unreadOnly);
    const response = await apiClient.get<PaginatedResponse<Notification>>('/notifications', {
      auth: true,
      params: query,
    });
    // Don't let a malformed payload crash consumers that map over `data`.
    return { ...response, data: Array.isArray(response?.data) ? response.data : [] };
  },

  /** GET /notifications/unread-count */
  async getUnreadCount(): Promise<number> {
    const response = await apiClient.get<ApiSuccessResponse<UnreadCount>>(
      '/notifications/unread-count',
      { auth: true }
    );
    return response.data?.count ?? 0;
  },

  /** PATCH /notifications/:id/read */
  async markRead(id: string): Promise<void> {
    await apiClient.patch<ApiSuccessResponse<unknown>>(
      `/notifications/${encodeURIComponent(id)}/read`,
      undefined,
      { auth: true }
    );
  },

  /** PATCH /notifications/read-all */
  async markAllRead(): Promise<MarkAllReadResult> {
    const response = await apiClient.patch<ApiSuccessResponse<MarkAllReadResult>>(
      '/notifications/read-all',
      undefined,
      { auth: true }
    );
    return response.data ?? { updated: 0 };
  },
};
