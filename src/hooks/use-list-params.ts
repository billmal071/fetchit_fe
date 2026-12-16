'use client';

import { parseAsInteger, parseAsString, useQueryStates } from 'nuqs';

/** The `?q=`, `?status=`, `?role=`, `?user=` and `?page=` of an admin list. */
export function useListParams() {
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
  return { ...params, page: Math.max(params.page, 1), setFilter, setPage };
}
