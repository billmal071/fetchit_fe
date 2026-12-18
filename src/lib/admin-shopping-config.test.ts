import { adminShoppingConfigService } from './admin-shopping-config';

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

describe('adminShoppingConfigService', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('gets the config and unwraps data', async () => {
    const calls = captureFetch({ success: true, data: { deliveryFee: 1500, updatedBy: null } });
    const result = await adminShoppingConfigService.get();
    expect(calls[0].url).toContain('/admin/shopping-config');
    expect(calls[0].init.method ?? 'GET').toBe('GET');
    expect(new Headers(calls[0].init.headers).get('Authorization')).toBe('Bearer test-access');
    expect(result.deliveryFee).toBe(1500);
  });

  it('patches only the given fields and unwraps data', async () => {
    const calls = captureFetch({ success: true, data: { vatPercent: 5 } });
    const result = await adminShoppingConfigService.update({ vatPercent: 5 });
    expect(calls[0].url).toContain('/admin/shopping-config');
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ vatPercent: 5 });
    expect(result.vatPercent).toBe(5);
  });

  it('sends expectedUpdatedAt next to the changed fields', async () => {
    const calls = captureFetch({ success: true, data: { vatPercent: 5 } });
    await adminShoppingConfigService.update({
      vatPercent: 5,
      expectedUpdatedAt: '2026-11-26T10:00:00.000Z',
    });
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      vatPercent: 5,
      expectedUpdatedAt: '2026-11-26T10:00:00.000Z',
    });
  });

  it('surfaces the stale-edit refusal as a 409 with its code', async () => {
    captureFetch(
      {
        success: false,
        statusCode: 409,
        code: 'SHOPPING_CONFIG_STALE',
        message: 'The shopping configuration was changed by someone else after you loaded it.',
        details: { currentUpdatedAt: '2026-11-26T11:00:00.000Z' },
      },
      { ok: false, status: 409 }
    );
    const error = await adminShoppingConfigService
      .update({ vatPercent: 5, expectedUpdatedAt: '2026-11-26T10:00:00.000Z' })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ statusCode: 409, code: 'SHOPPING_CONFIG_STALE' });
  });

  it('surfaces the server message on 422', async () => {
    captureFetch(
      {
        success: false,
        statusCode: 422,
        // the real envelope: the reason is only in details.errors, never in message
        message: 'Invalid shopping configuration',
        details: {
          errors: [
            {
              field: 'minShopperFee',
              message: 'minShopperFee (9000) must not be more than maxShopperFee (5000)',
            },
          ],
        },
      },
      { ok: false, status: 422 }
    );
    const error = await adminShoppingConfigService
      .update({ minShopperFee: 9000 })
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ statusCode: 422, message: 'Invalid shopping configuration' });
    expect((error as { displayMessage: string }).displayMessage).toBe(
      'Invalid shopping configuration: minShopperFee (9000) must not be more than maxShopperFee (5000)'
    );
  });
});
