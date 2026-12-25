/**
 * /auth/refresh returns the token pair nested under `tokens`, matching
 * /auth/login. A payload missing that must clear the session rather than
 * write `undefined` into localStorage, which used to leave a wedged session
 * that only a manual logout could clear.
 */
import {
  ApiError,
  apiClient,
  clearTokens,
  SESSION_CHANGED_CODE,
  SessionChangedError,
  setTokens,
} from './api-client';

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

describe('apiClient 401 retry across a session change', () => {
  /** An unsigned JWT-shaped token whose payload names `sub`. */
  const tokenFor = (sub: string, tag = 'a') =>
    `h.${btoa(JSON.stringify({ sub, tag }))}.s`;

  const json = (status: number, body: unknown): Response =>
    ({
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
      text: async () => JSON.stringify(body),
    }) as Response;

  const unauthorized = () => json(401, { success: false, statusCode: 401, message: 'Unauthorized' });
  const ok = (data: unknown) => json(200, { success: true, message: 'Success', data });

  type Call = { url: string; method?: string; auth?: string };
  let calls: Call[];

  /**
   * First hit on any non-refresh endpoint 401s, later ones succeed.
   * `onFirst401` / `onRefresh` run while that response is "in flight", which is
   * where another account signs in. `onRefresh` runs after the refresh request
   * was sent (so it carries the outgoing account's refresh token) and before
   * its response resolves; `refreshResponse` replaces that response.
   */
  const mockApi = (
    hooks: {
      onFirst401?: () => void;
      onRefresh?: () => void;
      refreshResponse?: () => Response | Promise<Response>;
    } = {}
  ) => {
    calls = [];
    let sends = 0;
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const auth = (init?.headers as Record<string, string> | undefined)?.Authorization;
      calls.push({ url, method: init?.method, auth });
      if (url.includes('/auth/refresh')) {
        hooks.onRefresh?.();
        if (hooks.refreshResponse) return hooks.refreshResponse();
        const sent = JSON.parse(String(init?.body)) as { refreshToken: string };
        // The API rotates the session the refresh token belongs to.
        const sub = sent.refreshToken.replace('refresh-', '');
        return ok({
          tokens: { accessToken: tokenFor(sub, 'rotated'), refreshToken: sent.refreshToken },
        });
      }
      sends += 1;
      if (sends === 1) {
        hooks.onFirst401?.();
        return unauthorized();
      }
      return ok({ id: 'saved' });
    }) as unknown as typeof fetch;
  };

  const sendsTo = (path: string) => calls.filter((call) => call.url.includes(path));

  beforeEach(() => {
    localStorage.clear();
    setTokens(tokenFor('user-a'), 'refresh-user-a');
  });

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('refreshes and retries when the same account still owns the session', async () => {
    mockApi();

    await expect(apiClient.patch('/handyman/profile', { bio: 'mine' })).resolves.toEqual({
      success: true,
      message: 'Success',
      data: { id: 'saved' },
    });

    expect(sendsTo('/auth/refresh')).toHaveLength(1);
    const sends = sendsTo('/handyman/profile');
    expect(sends).toHaveLength(2);
    expect(sends[0].auth).toBe(`Bearer ${tokenFor('user-a')}`);
    expect(sends[1].auth).toBe(`Bearer ${tokenFor('user-a', 'rotated')}`);
  });

  it('does not replay a read when another account signed in while it was in flight', async () => {
    mockApi({ onFirst401: () => setTokens(tokenFor('user-b'), 'refresh-user-b') });

    const error = (await apiClient
      .get('/handyman/profile')
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(SessionChangedError);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(SESSION_CHANGED_CODE);
    expect(sendsTo('/handyman/profile')).toHaveLength(1);
    // The new account's session is healthy: not refreshed, not ended.
    expect(sendsTo('/auth/refresh')).toHaveLength(0);
    expect(localStorage.getItem('accessToken')).toBe(tokenFor('user-b'));
    expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b');
  });

  it.each([
    ['patch', () => apiClient.patch('/handyman/profile', { bio: 'mine' })],
    ['post', () => apiClient.post('/handyman/profile/complete', { bio: 'mine' })],
    ['delete', () => apiClient.delete('/handyman/documents/d1')],
  ] as const)(
    'does not send a %s a second time once the session belongs to another account',
    async (_method, mutate) => {
      mockApi({ onFirst401: () => setTokens(tokenFor('user-b'), 'refresh-user-b') });

      await expect(mutate()).rejects.toBeInstanceOf(SessionChangedError);

      const sends = calls.filter((call) => !call.url.includes('/auth/refresh'));
      expect(sends).toHaveLength(1);
      expect(sends[0].auth).toBe(`Bearer ${tokenFor('user-a')}`);
      expect(calls.some((call) => call.auth === `Bearer ${tokenFor('user-b')}`)).toBe(false);
    }
  );

  const signInAsB = () => setTokens(tokenFor('user-b'), 'refresh-user-b');
  const expectUserBUntouched = () => {
    expect(localStorage.getItem('accessToken')).toBe(tokenFor('user-b'));
    expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b');
    expect(document.cookie).toContain(`accessToken=${tokenFor('user-b')}`);
  };

  it('drops a refresh response that lands after another account signed in', async () => {
    // user-a's refresh is already on the wire when user-b signs in, and the
    // API answers it with user-a's rotated tokens.
    mockApi({ onRefresh: signInAsB });

    await expect(apiClient.patch('/handyman/profile', { bio: 'mine' })).rejects.toBeInstanceOf(
      SessionChangedError
    );

    const refreshes = sendsTo('/auth/refresh');
    expect(refreshes).toHaveLength(1);
    expect(sendsTo('/handyman/profile')).toHaveLength(1);
    expect(calls.some((call) => call.auth === `Bearer ${tokenFor('user-b')}`)).toBe(false);
    // user-a's tokens were not written over user-b's.
    expectUserBUntouched();
  });

  it('drops that response too when the outgoing access token names no account', async () => {
    localStorage.setItem('accessToken', 'opaque-token');
    mockApi({ onRefresh: signInAsB });

    await expect(apiClient.get('/handyman/profile')).rejects.toBeInstanceOf(SessionChangedError);

    expect(sendsTo('/handyman/profile')).toHaveLength(1);
    expectUserBUntouched();
  });

  it.each([
    [
      'is refused',
      () => json(401, { success: false, statusCode: 401, message: 'Invalid refresh token' }),
    ],
    ['is malformed', () => ok({})],
    [
      'is not JSON',
      () =>
        ({
          ok: false,
          status: 502,
          json: async () => {
            throw new Error('not json');
          },
        }) as unknown as Response,
    ],
    [
      'never arrives',
      () => {
        throw new TypeError('Failed to fetch');
      },
    ],
  ] as const)(
    "keeps the next account's session when the outgoing refresh %s",
    async (_case, refreshResponse) => {
      mockApi({ onRefresh: signInAsB, refreshResponse });

      await expect(apiClient.patch('/handyman/profile', { bio: 'mine' })).rejects.toBeInstanceOf(
        SessionChangedError
      );

      expect(sendsTo('/handyman/profile')).toHaveLength(1);
      // Not cleared, not ended: user-b stays signed in.
      expectUserBUntouched();
    }
  );

  it('still ends the session when its own refresh is refused', async () => {
    mockApi({
      refreshResponse: () =>
        json(401, { success: false, statusCode: 401, message: 'Invalid refresh token' }),
    });

    const error = (await apiClient
      .patch('/handyman/profile', { bio: 'mine' })
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(SessionChangedError);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it('retries with the stored tokens when the same account was refreshed elsewhere', async () => {
    // Another tab rotated this account's tokens first, so this refresh loses.
    const rotated = tokenFor('user-a', 'other-tab');
    mockApi({
      onRefresh: () => setTokens(rotated, 'refresh-user-a-2'),
      refreshResponse: () =>
        json(401, { success: false, statusCode: 401, message: 'Invalid refresh token' }),
    });

    await expect(apiClient.patch('/handyman/profile', { bio: 'mine' })).resolves.toMatchObject({
      data: { id: 'saved' },
    });

    const sends = sendsTo('/handyman/profile');
    expect(sends).toHaveLength(2);
    expect(sends[1].auth).toBe(`Bearer ${rotated}`);
    expect(localStorage.getItem('refreshToken')).toBe('refresh-user-a-2');
  });

  it('does not bring a session back when it was signed out during the refresh', async () => {
    mockApi({ onRefresh: () => clearTokens() });

    const error = (await apiClient
      .patch('/handyman/profile', { bio: 'mine' })
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(SessionChangedError);
    expect(sendsTo('/handyman/profile')).toHaveLength(1);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it('still ends the session when it was signed out, not handed to another account', async () => {
    mockApi({ onFirst401: () => clearTokens() });

    const error = (await apiClient
      .patch('/handyman/profile', { bio: 'mine' })
      .catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error).not.toBeInstanceOf(SessionChangedError);
    expect(sendsTo('/handyman/profile')).toHaveLength(1);
    expect(localStorage.getItem('accessToken')).toBeNull();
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
