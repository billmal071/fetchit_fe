import { notificationService } from './notifications';

const originalFetch = global.fetch;

describe('lib/notifications', () => {
  let calls: { url: URL; init: RequestInit | undefined }[];
  let body: unknown;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'test-access');
    calls = [];
    body = { success: true, message: 'ok', data: null };
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: new URL(String(input)), init });
      return { ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) } as Response;
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('lists with page, limit and unreadOnly query params', async () => {
    body = {
      success: true,
      message: 'ok',
      data: [],
      meta: { page: 2, limit: 5, total: 0, totalPages: 0 },
    };
    const res = await notificationService.list({ page: 2, limit: 5, unreadOnly: true });
    const { url, init } = calls[0];
    expect(url.pathname).toMatch(/\/notifications$/);
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('limit')).toBe('5');
    expect(url.searchParams.get('unreadOnly')).toBe('true');
    expect(init?.method).toBe('GET');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer test-access');
    expect(res.meta.page).toBe(2);
  });

  it('omits params that were not given and sends unreadOnly=false', async () => {
    body = { success: true, message: 'ok', data: [], meta: {} };
    await notificationService.list();
    expect([...calls[0].url.searchParams.keys()]).toEqual([]);
    await notificationService.list({ unreadOnly: false });
    expect(calls[1].url.searchParams.get('unreadOnly')).toBe('false');
  });

  it('reads the unread count from the envelope', async () => {
    body = { success: true, message: 'ok', data: { count: 7 } };
    await expect(notificationService.getUnreadCount()).resolves.toBe(7);
    expect(calls[0].url.pathname).toMatch(/\/notifications\/unread-count$/);
    expect(calls[0].init?.method).toBe('GET');
  });

  it('marks one notification read with PATCH', async () => {
    await notificationService.markRead('abc/1');
    expect(calls[0].url.pathname).toMatch(/\/notifications\/abc%2F1\/read$/);
    expect(calls[0].init?.method).toBe('PATCH');
  });

  it('marks all read with PATCH and returns the updated count', async () => {
    body = { success: true, message: 'ok', data: { updated: 3 } };
    await expect(notificationService.markAllRead()).resolves.toEqual({ updated: 3 });
    expect(calls[0].url.pathname).toMatch(/\/notifications\/read-all$/);
    expect(calls[0].init?.method).toBe('PATCH');
  });

  it('falls back to an empty array when data is not an array', async () => {
    body = { success: true, message: 'ok', data: null, meta: { page: 1, limit: 5, total: 0, totalPages: 0 } };
    const res = await notificationService.list();
    expect(res.data).toEqual([]);
  });
});
