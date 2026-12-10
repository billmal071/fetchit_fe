/**
 * /auth/refresh returns the token pair nested under `tokens`, matching
 * /auth/login. A payload missing that must clear the session rather than
 * write `undefined` into localStorage, which used to leave a wedged session
 * that only a manual logout could clear.
 */
import { ApiError, apiClient, clearTokens } from './api-client';

const originalFetch = global.fetch;

const refreshResponse = (data: unknown): Response =>
  ({
    ok: true,
    status: 200,
    json: async () => ({ success: true, message: 'Success', data }),
    text: async () => JSON.stringify({ success: true, message: 'Success', data }),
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
          text: async () => JSON.stringify({ success: false, statusCode: 401, message: 'Unauthorized' }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ success: true, message: 'Success', data: { id: 'u1' } }),
      } as Response;
    }) as unknown as typeof fetch;

    await apiClient.get('/users/me');
    return {
      accessToken: localStorage.getItem('accessToken'),
      refreshToken: localStorage.getItem('refreshToken'),
    };
  };

  it('stores the tokens from the nested shape', async () => {
    const stored = await runRefresh({
      tokens: { accessToken: 'new-access', refreshToken: 'new-refresh' },
    });

    expect(stored.accessToken).toBe('new-access');
    expect(stored.refreshToken).toBe('new-refresh');
  });

  it('clears the session on the retired flat shape instead of storing undefined', async () => {
    await expect(
      runRefresh({ accessToken: 'flat-access', refreshToken: 'flat-refresh' })
    ).rejects.toThrow();

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it('clears tokens rather than storing undefined when the payload is malformed', async () => {
    await expect(runRefresh({ somethingElse: true })).rejects.toThrow();

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });
});

describe('ApiError.displayMessage', () => {
  it('lists the reasons the backend nests in details.errors (ValidationException)', () => {
    const error = new ApiError(
      'Invalid shopping configuration',
      422,
      undefined,
      undefined,
      undefined,
      {
        errors: [
          {
            field: 'minShopperFee',
            message: 'minShopperFee (6000) must not be more than maxShopperFee (5000)',
          },
        ],
      }
    );
    expect(error.displayMessage).toBe(
      'Invalid shopping configuration: minShopperFee (6000) must not be more than maxShopperFee (5000)'
    );
  });

  it('still lists a plain array of field errors, and falls back to the message', () => {
    expect(
      new ApiError('Validation failed', 400, undefined, undefined, undefined, [
        { field: 'a', message: 'a is bad' },
        { field: 'b', message: 'b is bad' },
      ]).displayMessage
    ).toBe('Validation failed: a is bad, b is bad');
    expect(new ApiError('Nope', 500).displayMessage).toBe('Nope');
    expect(
      new ApiError('Nope', 422, undefined, undefined, undefined, { errors: [] }).displayMessage
    ).toBe('Nope');
  });
});

describe('apiClient request headers', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('accessToken', 'stored-token');
  });
  afterEach(() => {
    global.fetch = originalFetch;
  });

  const capture = () => {
    const fetchMock = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, data: {} }),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
    return () => {
      const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
      return init.headers as Record<string, string>;
    };
  };

  it('keeps Authorization when the caller passes its own headers', async () => {
    const sent = capture();
    await apiClient.get('/x', { headers: { 'X-Custom': '1' } });
    expect(sent().Authorization).toBe('Bearer stored-token');
    expect(sent()['x-custom']).toBe('1');
    expect(sent()['Content-Type']).toBe('application/json');
  });

  it('lets the stored token win over a caller-supplied Authorization, sent once', async () => {
    const sent = capture();
    await apiClient.get('/x', { headers: { authorization: 'Bearer caller' } });
    expect(sent().Authorization).toBe('Bearer stored-token');
    expect(sent().authorization).toBeUndefined();
  });

  it('does not force a Content-Type on FormData bodies', async () => {
    const sent = capture();
    await apiClient.post('/x', new FormData());
    expect(sent()['Content-Type']).toBeUndefined();
    expect(sent()['content-type']).toBeUndefined();
    expect(sent().Authorization).toBe('Bearer stored-token');
  });

  it('respects a caller Content-Type of any casing', async () => {
    const sent = capture();
    await apiClient.post('/x', { a: 1 }, { headers: { 'content-type': 'application/vnd.api+json' } });
    expect(sent()['content-type']).toBe('application/vnd.api+json');
    expect(sent()['Content-Type']).toBeUndefined();
  });
});

describe('clearTokens', () => {
  it('purges only the legacy unscoped drafts, so an expired session keeps the per-user draft', () => {
    localStorage.setItem('shopper_onboarding_draft', 'x');
    localStorage.setItem('handyman_onboarding_draft', 'x');
    localStorage.setItem('shopper_onboarding_draft:u1', 'keep');
    localStorage.setItem('unrelated', 'keep');
    clearTokens();
    expect(localStorage.getItem('shopper_onboarding_draft')).toBeNull();
    expect(localStorage.getItem('handyman_onboarding_draft')).toBeNull();
    expect(localStorage.getItem('shopper_onboarding_draft:u1')).toBe('keep');
    expect(localStorage.getItem('unrelated')).toBe('keep');
  });
});
