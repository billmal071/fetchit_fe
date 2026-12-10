import { adminShopperService } from './admin';

const originalFetch = global.fetch;

const captureFetch = (response: unknown) => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return { ok: true, status: 200, json: async () => response, text: async () => JSON.stringify(response) } as Response;
  }) as unknown as typeof fetch;
  return calls;
};

describe('adminShopperService', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('lists with state, page and limit as query params', async () => {
    const calls = captureFetch({
      data: [{ id: 's1' }],
      meta: { page: 2, limit: 10, total: 11, totalPages: 2 },
    });
    const result = await adminShopperService.list({ state: 'APPROVED', page: 2, limit: 10 });
    const url = new URL(calls[0].url);
    expect(url.pathname).toContain('/admin/shopper-verification');
    expect(url.searchParams.get('state')).toBe('APPROVED');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('limit')).toBe('10');
    expect(result.data).toHaveLength(1);
  });

  it('omits state when not given so the API default applies', async () => {
    const calls = captureFetch({ data: [], meta: {} });
    await adminShopperService.list({ page: 1 });
    expect(new URL(calls[0].url).searchParams.has('state')).toBe(false);
  });

  it('approves with PATCH and unwraps data', async () => {
    const calls = captureFetch({ data: { id: 's1', accountState: 'APPROVED' } });
    const result = await adminShopperService.approve('s1', { submittedAt: '2026-11-20T10:00:00.000Z' });
    expect(calls[0].url).toContain('/admin/shopper-verification/s1/approve');
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      submittedAt: '2026-11-20T10:00:00.000Z',
    });
    expect(result.accountState).toBe('APPROVED');
  });

  it('rejects with the reason and submittedAt in the body', async () => {
    const calls = captureFetch({ data: { id: 's1' } });
    await adminShopperService.reject('s1', {
      reason: 'Add a market',
      submittedAt: '2026-11-20T10:00:00.000Z',
    });
    expect(calls[0].url).toContain('/admin/shopper-verification/s1/reject');
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      reason: 'Add a market',
      submittedAt: '2026-11-20T10:00:00.000Z',
    });
  });
});
