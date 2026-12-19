import { ApiError } from './api-client';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const isUuid = (value: string): boolean => UUID.test(value);

/**
 * An id from the address bar, checked before it goes into an API path: `new URL` resolves dots
 * and slashes, so anything else could reach another endpoint. Throws what the API would answer.
 */
export function requireUuid(id: string): string {
  if (!isUuid(id)) throw new ApiError('Not found', 404);
  return id;
}
