import type { IsoDateTime, PaginationParams } from '@/types/api';

/** An in-app notification, as returned by `GET /notifications`. */
export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  /** In-app path to open on click. Untrusted: validate with `safeHref`. */
  href: string | null;
  data: Record<string, unknown> | null;
  read: boolean;
  readAt: IsoDateTime | null;
  createdAt: IsoDateTime;
}

export interface NotificationListParams extends Pick<PaginationParams, 'page' | 'limit'> {
  unreadOnly?: boolean;
}

/** `GET /notifications/unread-count` */
export interface UnreadCount {
  count: number;
}

/** `PATCH /notifications/read-all` */
export interface MarkAllReadResult {
  updated: number;
}
