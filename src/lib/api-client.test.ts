/**
 * /auth/refresh returns the token pair nested under `tokens`, matching
 * /auth/login. A payload missing that must clear the session rather than
 * write `undefined` into localStorage, which used to leave a wedged session
 * that only a manual logout could clear.
 */
import { ApiError, apiClient } from './api-client';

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
