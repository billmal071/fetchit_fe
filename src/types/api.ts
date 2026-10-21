/**
 * Transport-level shapes shared by every Fetchit domain.
 *
 * The API wraps all successful responses in `{ success, message, data,
 * timestamp }` and paginated collections add a `meta` block. These live here so
 * the handyman and shopper contracts describe the same envelope rather than
 * each redeclaring it.
 */

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  message: string;
  data: T[];
  meta: PaginationMeta;
  timestamp: string;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

/** Money is always minor-unit-free NGN integers from the API. */
export type Naira = number;

/** ISO-8601 timestamp string. */
export type IsoDateTime = string;
