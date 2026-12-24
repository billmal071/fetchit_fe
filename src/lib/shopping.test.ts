import { shoppingService } from './shopping';
import type { CreateShoppingRequestPayload } from '@/types/shopping';

const originalFetch = global.fetch;

/** Answers each request in turn, repeating the last, and records what was sent. */
function captureFetch(...responses: unknown[]) {
  const calls: Array<{ method?: string; path: string; query: object; body: unknown }> = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({
      method: init?.method,
      path: url.pathname.replace('/api/v1', ''),
      query: Object.fromEntries(url.searchParams),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    });
    const response = responses[Math.min(calls.length, responses.length) - 1];
    const text = JSON.stringify(response);
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => response,
      text: async () => text,
    } as Response;
  }) as unknown as typeof fetch;
  return calls;
}

beforeEach(() => localStorage.setItem('accessToken', 'test-access'));
afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

const payload: CreateShoppingRequestPayload = {
  locationId: 'loc-1',
  deliveryAddress: { text: '12 Admiralty Way' },
  items: [
    {
      name: 'Tomatoes',
      brand: 'Any',
      size: 'Any',
      quantity: 1,
      unit: 'kg',
      estimatedUnitPrice: 4500,
      substitutionPreference: 'REFUND',
    },
  ],
};

describe('shoppingService', () => {
  it.each([
    ['get', () => shoppingService.get('r1'), 'GET', '/shopping-requests/r1', undefined],
    ['create', () => shoppingService.create(payload), 'POST', '/shopping-requests', payload],
    ['cancel', () => shoppingService.cancel('r1'), 'DELETE', '/shopping-requests/r1', undefined],
    [
      'acceptOffer',
      () => shoppingService.acceptOffer('r1', 'o1'),
      'POST',
      '/shopping-requests/r1/offers/o1/accept',
      undefined,
    ],
    [
      'cancelOrder',
      () => shoppingService.cancelOrder('ord1'),
      'POST',
      '/shopping-orders/ord1/cancel',
      {},
    ],
  ])('%s sends the request the API expects', async (_name, run, method, path, body) => {
    const calls = captureFetch({ data: { id: 'x1' } });
    expect(await run()).toEqual({ id: 'x1' });
    expect(calls).toEqual([{ method, path, query: {}, body }]);
  });

  it('lists with only the filters given', async () => {
    const calls = captureFetch({ data: [], meta: {} });
    await shoppingService.list({ status: 'OPEN', page: 2, limit: 10 });
    await shoppingService.list();
    expect(calls.map((call) => [call.path, call.query])).toEqual([
      ['/shopping-requests', { status: 'OPEN', page: '2', limit: '10' }],
      ['/shopping-requests', {}],
    ]);
  });

  it('keeps an id from the address bar inside its own path', async () => {
    const calls = captureFetch({ data: {} });
    await shoppingService.get('../users/me?x=1');
    expect(calls[0].path).toBe('/shopping-requests/..%2Fusers%2Fme%3Fx%3D1');
    await expect(shoppingService.get('..')).rejects.toMatchObject({ statusCode: 404 });
    expect(calls).toHaveLength(1);
  });

  it('looks through every page of active orders, then the completed ones', async () => {
    const order = { id: 'ord1', requestId: 'r1' };
    const calls = captureFetch(
      { data: [{ id: 'a', requestId: 'other' }], meta: { totalPages: 2 } },
      { data: [], meta: { totalPages: 2 } },
      { data: [order], meta: { totalPages: 1 } }
    );
    expect(await shoppingService.getOrderForRequest('r1')).toEqual(order);
    expect(calls.map((call) => [call.path, call.query])).toEqual([
      ['/shopping-orders', { filter: 'active', limit: '100', page: '1' }],
      ['/shopping-orders', { filter: 'active', limit: '100', page: '2' }],
      ['/shopping-orders', { filter: 'completed', limit: '100', page: '1' }],
    ]);
  });
});
