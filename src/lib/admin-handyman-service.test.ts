import { adminService } from './admin';

const originalFetch = global.fetch;
const REVIEWED = '2026-11-20T10:00:00.000Z';

const captureFetch = (response: unknown) => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return { ok: true, status: 200, json: async () => response, text: async () => JSON.stringify(response) } as Response;
  }) as unknown as typeof fetch;
  return calls;
};

describe('adminService handyman decisions send reviewedUpdatedAt', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('approve', async () => {
    const calls = captureFetch({ data: { id: 'p1' } });
    await adminService.approveHandyman('p1', { reviewedUpdatedAt: REVIEWED });
    expect(calls[0].url).toContain('/admin/handyman-verification/p1/approve');
    expect(calls[0].init.method).toBe('PATCH');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ reviewedUpdatedAt: REVIEWED });
  });

  it('reject', async () => {
    const calls = captureFetch({ data: { id: 'p1' } });
    await adminService.rejectHandyman('p1', { reason: 'Blurry ID', reviewedUpdatedAt: REVIEWED });
    expect(calls[0].url).toContain('/admin/handyman-verification/p1/reject');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      reason: 'Blurry ID',
      reviewedUpdatedAt: REVIEWED,
    });
  });

  it('document review', async () => {
    const calls = captureFetch({ data: { id: 'd1' } });
    await adminService.reviewDocument('p1', 'd1', { status: 'APPROVED', reviewedUpdatedAt: REVIEWED });
    expect(calls[0].url).toContain('/admin/handyman-verification/p1/documents/d1/review');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      status: 'APPROVED',
      reviewedUpdatedAt: REVIEWED,
    });
  });
});
