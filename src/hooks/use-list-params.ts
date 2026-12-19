'use client';

import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import type { FilterOption } from '@/lib/admin-console';

/** The API's limit for a search term. */
const MAX_SEARCH = 100;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const oneOf = (value: string, options?: ReadonlyArray<FilterOption>): string =>
  !options || options.some((option) => option.value === value) ? value : '';

/**
 * The `?q=`, `?status=`, `?role=`, `?user=` and `?page=` of an admin list.
 *
 * The URL can be edited by hand, and the API answers 400 to a value it doesn't know, so a status
 * or role that isn't one of `options`, or a user that isn't an id, counts as no filter.
 */
export function useListParams(
  options: { status?: ReadonlyArray<FilterOption>; role?: ReadonlyArray<FilterOption> } = {}
) {
  const [params, setParams] = useQueryStates({
    q: parseAsString.withDefault(''),
    status: parseAsString.withDefault(''),
    role: parseAsString.withDefault(''),
    user: parseAsString.withDefault(''),
    page: parseAsInteger.withDefault(1),
  });
  /** Changing a filter goes back to the first page. */
  const setFilter = (name: 'q' | 'status' | 'role' | 'user', value: string) =>
    void setParams({ [name]: value || null, page: null });
  const setPage = (page: number) => void setParams({ page: page <= 1 ? null : page });
  return {
    q: params.q.slice(0, MAX_SEARCH),
    status: oneOf(params.status, options.status),
    role: oneOf(params.role, options.role),
    user: UUID.test(params.user) ? params.user : '',
    page: Math.max(params.page, 1),
    setFilter,
    setPage,
  };
}
