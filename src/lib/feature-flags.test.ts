import { ApiError } from './api-client';
import {
  adminFeatureFlagService,
  featureFlagService,
  isFeatureDisabledError,
} from './feature-flags';

const originalFetch = global.fetch;

const captureFetch = (response: unknown, init: { ok?: boolean; status?: number } = {}) => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, reqInit?: RequestInit) => {
    calls.push({ url: String(input), init: reqInit ?? {} });
    return {
      ok: init.ok ?? true,
      status: init.status ?? 200,
      json: async () => response,
      text: async () => JSON.stringify(response),
    } as Response;
  }) as unknown as typeof fetch;
  return calls;
};

describe('feature flag services', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('gets the caller flags and unwraps data.flags', async () => {
    const calls = captureFetch({ success: true, data: { flags: { shopper_orders: false } } });
    expect(await featureFlagService.get()).toEqual({ shopper_orders: false });
    expect(calls[0].url).toContain('/feature-flags');
    expect(calls[0].init.method).toBe('GET');
  });

  it('lists the admin flags', async () => {
    const calls = captureFetch({ success: true, data: [{ key: 'shopper_orders' }] });
    expect(await adminFeatureFlagService.list()).toEqual([{ key: 'shopper_orders' }]);
    expect(calls[0].url).toContain('/admin/feature-flags');
  });

  it('PATCHes only the given fields to the flag key', async () => {
    const calls = captureFetch({ success: true, data: { key: 'shopper_orders', enabled: false } });
    await adminFeatureFlagService.update('shopper_orders', { enabled: false });
    expect(calls[0].url).toContain('/admin/feature-flags/shopper_orders');
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ enabled: false });
  });

  it('recognises 404 FEATURE_DISABLED only', () => {
    expect(
      isFeatureDisabledError(new ApiError('x', 404, 'Not Found', '/p', 'FEATURE_DISABLED'))
    ).toBe(true);
    expect(isFeatureDisabledError(new ApiError('x', 404, 'Not Found', '/p', 'NOT_FOUND'))).toBe(
      false
    );
    expect(
      isFeatureDisabledError(new ApiError('x', 403, 'Forbidden', '/p', 'FEATURE_DISABLED'))
    ).toBe(false);
    expect(isFeatureDisabledError(null)).toBe(false);
  });
});
