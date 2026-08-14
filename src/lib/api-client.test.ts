/**
 * The refresh endpoint is being migrated from a flat token pair to the nested
 * `tokens` shape that /auth/login already uses. The client must handle both so
 * it keeps working either side of the backend deploy.
 */
import { apiClient } from './api-client';

const originalFetch = global.fetch;

const refreshResponse = (data: unknown): Response =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ success: true, message: 'Success', data }),
  }) as Response;

describe('apiClient token refresh', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'expired-access');
    localStorage.setItem('refreshToken', 'stored-refresh');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  /** Drives a 401 -> refresh -> retry cycle and returns the stored tokens. */
  const runRefresh = async (refreshPayload: unknown) => {
    let call = 0;
    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/auth/refresh')) return refreshResponse(refreshPayload);
      call += 1;
      if (call === 1) {
        return {
          ok: false,
          status: 401,
          json: async () => ({ success: false, statusCode: 401, message: 'Unauthorized' }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ success: true, message: 'Success', data: { id: 'u1' } }),
      } as Response;
    }) as unknown as typeof fetch;

    await apiClient.get('/users/me');
    return {
      accessToken: localStorage.getItem('accessToken'),
      refreshToken: localStorage.getItem('refreshToken'),
    };
  };

  it('accepts the nested tokens shape', async () => {
    const stored = await runRefresh({
      tokens: { accessToken: 'new-access', refreshToken: 'new-refresh' },
    });

    expect(stored.accessToken).toBe('new-access');
    expect(stored.refreshToken).toBe('new-refresh');
  });

  it('still accepts the legacy flat shape', async () => {
    const stored = await runRefresh({ accessToken: 'flat-access', refreshToken: 'flat-refresh' });

    expect(stored.accessToken).toBe('flat-access');
    expect(stored.refreshToken).toBe('flat-refresh');
  });

  it('clears tokens rather than storing undefined when the payload is malformed', async () => {
    await expect(runRefresh({ somethingElse: true })).rejects.toThrow();

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});
