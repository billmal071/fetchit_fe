/** @jest-environment jsdom */
import { ApiError, apiClient, clearTokens, readStoredSession, setTokens } from './api-client';
import { createSessionWatch, type SessionWatchDeps } from './session-watch';

/** An unsigned JWT-shaped token whose payload names `sub` (or nobody). */
const tokenFor = (sub: string | null, tag = 'a') =>
  `h.${btoa(JSON.stringify(sub ? { sub, tag } : { tag }))}.s`;

/**
 * What another tab's write looks like from here: storage changes without this
 * tab's own-write signal. The watch is then asked to look, as the `storage`
 * event listener does.
 */
const elsewhere = {
  signIn(sub: string | null, tag = 'a') {
    localStorage.setItem('accessToken', tokenFor(sub, tag));
    localStorage.setItem('refreshToken', `refresh-${sub}-${tag}`);
  },
  signOut() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  },
};

const setup = (pathname = '/customer/requests') => {
  const deps: jest.Mocked<SessionWatchDeps> = {
    read: jest.fn(readStoredSession),
    cachedUserId: jest.fn(() => undefined as string | undefined),
    dropCache: jest.fn(),
    navigate: jest.fn(),
    pathname: jest.fn(() => pathname),
  };
  const watch = createSessionWatch(deps);
  const stop = watch.start();
  return { deps, watch, stop };
};

const stops: Array<() => void> = [];
const started = (pathname?: string) => {
  const context = setup(pathname);
  stops.push(context.stop);
  return context;
};

beforeEach(() => {
  localStorage.clear();
  document.cookie = 'accessToken=; path=/; max-age=0';
});

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  jest.restoreAllMocks();
});

describe('session watch', () => {
  it('reports every signal, whatever the rule decides', () => {
    elsewhere.signIn('user-a');
    const onSignal = jest.fn();
    const watch = createSessionWatch({ ...started().deps, onSignal });
    stops.push(watch.start());

    watch.check(); // nothing changed
    expect(onSignal).toHaveBeenCalledTimes(1);
    setTokens(tokenFor('user-a', 'rotated'), 'refresh-2'); // this tab's own write
    expect(onSignal).toHaveBeenCalledTimes(2);
    clearTokens();
    expect(onSignal).toHaveBeenCalledTimes(3);
  });

  it('drops the cache and leaves once when another account signs in elsewhere', () => {
    elsewhere.signIn('user-a');
    const { deps, watch } = started();

    elsewhere.signIn('user-b');
    watch.check();

    expect(deps.dropCache).toHaveBeenCalledTimes(1);
    expect(deps.navigate).toHaveBeenCalledTimes(1);
    expect(deps.navigate).toHaveBeenCalledWith('/onboarding');

    // The second token key's event, a focus check, a refused replay, even a
    // third account: the page is already unloading.
    watch.check();
    elsewhere.signIn('user-c');
    watch.check();
    expect(deps.dropCache).toHaveBeenCalledTimes(1);
    expect(deps.navigate).toHaveBeenCalledTimes(1);
  });

  it('acts on the first of the two token writes (access token replaced, refresh token not yet)', () => {
    elsewhere.signIn('user-a');
    const { deps, watch } = started();

    localStorage.setItem('accessToken', tokenFor('user-b'));
    watch.check();

    expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
  });

  it('does nothing when the same account rotates its tokens', () => {
    elsewhere.signIn('user-a');
    const { deps, watch } = started();

    elsewhere.signIn('user-a', 'rotated');
    watch.check();
    watch.check();

    expect(deps.dropCache).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it('goes to login when the session is signed out in another tab', () => {
    elsewhere.signIn('user-a');
    const { deps, watch } = started('/admin/verifications/p1');

    // Half-way through the other tab's clear: the refresh token is still there.
    localStorage.removeItem('accessToken');
    watch.check();
    expect(deps.navigate).not.toHaveBeenCalled();

    localStorage.removeItem('refreshToken');
    watch.check();
    expect(deps.dropCache).toHaveBeenCalledTimes(1);
    expect(deps.navigate).toHaveBeenCalledTimes(1);
    expect(deps.navigate).toHaveBeenCalledWith('/login');
  });

  it('does not reload after it re-adopts the session it was sent away for (no loop)', () => {
    elsewhere.signIn('user-a');
    const first = started();
    elsewhere.signIn('user-b');
    first.watch.check();
    expect(first.deps.navigate).toHaveBeenCalledTimes(1);

    // The page it navigated to starts over with what is stored.
    const reloaded = started('/onboarding');
    reloaded.watch.check();
    expect(reloaded.deps.dropCache).not.toHaveBeenCalled();
    expect(reloaded.deps.navigate).not.toHaveBeenCalled();
  });

  it('adopts a sign-in elsewhere quietly when this tab was signed out', () => {
    const { deps, watch } = started('/login');

    elsewhere.signIn('user-b');
    watch.check();
    expect(deps.dropCache).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();

    // From then on it is working as user-b.
    elsewhere.signIn('user-c');
    watch.check();
    expect(deps.dropCache).toHaveBeenCalledTimes(1);
  });

  it('does not treat an unreadable subject as a different account', () => {
    elsewhere.signIn(null);
    const { deps, watch } = started();

    // Rotation of tokens that name nobody: nothing to compare.
    elsewhere.signIn(null, 'rotated');
    watch.check();
    // A session with a subject appears, but who this tab was is unknown.
    elsewhere.signIn('user-b');
    watch.check();

    expect(deps.dropCache).not.toHaveBeenCalled();
    expect(deps.navigate).not.toHaveBeenCalled();
  });

  it('falls back to the cached account when its own tokens name nobody', () => {
    elsewhere.signIn(null);
    const { deps, watch } = started();
    deps.cachedUserId.mockReturnValue('user-a');

    elsewhere.signIn('user-a');
    watch.check();
    expect(deps.navigate).not.toHaveBeenCalled();

    elsewhere.signIn('user-b');
    watch.check();
    expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
  });

  it('keeps what it knows when the stored subject becomes unreadable, then compares again', () => {
    elsewhere.signIn('user-a');
    const { deps, watch } = started();

    elsewhere.signIn(null);
    watch.check();
    expect(deps.navigate).not.toHaveBeenCalled();

    elsewhere.signIn('user-b');
    watch.check();
    expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
  });

  it('reads the account from the refresh token when the access token is missing', () => {
    localStorage.setItem('refreshToken', tokenFor('user-a'));
    const { deps, watch } = started();

    localStorage.setItem('refreshToken', tokenFor('user-b'));
    watch.check();

    expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
  });

  it.each(['/', '/login', '/register', '/auth/oauth-callback'])(
    'drops the cache but does not navigate away from %s',
    (pathname) => {
      elsewhere.signIn('user-a');
      const { deps, watch } = started(pathname);

      elsewhere.signIn('user-b');
      watch.check();
      expect(deps.dropCache).toHaveBeenCalledTimes(1);

      elsewhere.signOut();
      watch.check();
      expect(deps.dropCache).toHaveBeenCalledTimes(2);
      expect(deps.navigate).not.toHaveBeenCalled();
    }
  );

  describe("this tab's own writes", () => {
    it('never navigates for a sign-in made here, and drops the cache only for a different account', () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps, watch } = started('/onboarding');

      // A refresh.
      setTokens(tokenFor('user-a', 'rotated'), 'refresh-user-a-2');
      expect(deps.dropCache).not.toHaveBeenCalled();

      // Login, register or the OAuth callback installing another account.
      setTokens(tokenFor('user-b'), 'refresh-user-b');
      expect(deps.dropCache).toHaveBeenCalledTimes(1);
      expect(deps.navigate).not.toHaveBeenCalled();

      // Later signals find the tab already working as user-b.
      watch.check();
      expect(deps.dropCache).toHaveBeenCalledTimes(1);
      expect(deps.navigate).not.toHaveBeenCalled();
    });

    it('leaves a logout made here to its caller', () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps, watch } = started();

      clearTokens();
      watch.check();

      expect(deps.dropCache).not.toHaveBeenCalled();
      expect(deps.navigate).not.toHaveBeenCalled();
    });

    it('stops reacting once stopped', () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps, stop } = setup();
      stop();

      setTokens(tokenFor('user-b'), 'refresh-user-b');

      expect(deps.dropCache).not.toHaveBeenCalled();
    });
  });

  describe('a replay ApiClient refuses', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    const respondWith401After = (before: () => void) => {
      global.fetch = jest.fn(async () => {
        before();
        return { ok: false, status: 401, text: async () => JSON.stringify({ message: 'Unauthorized' }) };
      }) as unknown as typeof fetch;
    };

    it('sends the tab away when the session went to another account in another tab', async () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps } = started('/admin');
      respondWith401After(() => elsewhere.signIn('user-b'));

      const error = await apiClient.get('/admin/handymen/pending').catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).code).toBe('SESSION_CHANGED');
      expect(deps.dropCache).toHaveBeenCalledTimes(1);
      expect(deps.navigate).toHaveBeenCalledTimes(1);
      expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
      // The newer session is untouched.
      expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b-a');
    });

    it("treats its own refresh installing a different account as a handover, not an own write", async () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps } = started('/customer/requests');
      // user-b signed in elsewhere and this tab has not heard yet (no check).
      elsewhere.signIn('user-b');
      const respond = (status: number, body: unknown) => ({
        ok: status < 300,
        status,
        json: async () => body,
        text: async () => JSON.stringify(body),
      });
      let sends = 0;
      global.fetch = jest.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('/auth/refresh')) {
          // The stored refresh token is user-b's, so the API renews user-b.
          return respond(200, {
            data: {
              tokens: { accessToken: tokenFor('user-b', 'rotated'), refreshToken: 'refresh-user-b-2' },
            },
          });
        }
        sends += 1;
        return sends === 1 ? respond(401, { message: 'Unauthorized' }) : respond(200, { data: [] });
      }) as unknown as typeof fetch;

      await apiClient.get('/customer/requests');

      expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b-2');
      expect(deps.dropCache).toHaveBeenCalledTimes(1);
      expect(deps.navigate).toHaveBeenCalledTimes(1);
      expect(deps.navigate).toHaveBeenCalledWith('/onboarding');
    });

    it('does nothing when its own refresh renews the account it is working as', async () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps } = started('/customer/requests');
      const respond = (status: number, body: unknown) => ({
        ok: status < 300,
        status,
        json: async () => body,
        text: async () => JSON.stringify(body),
      });
      let sends = 0;
      global.fetch = jest.fn(async (input: RequestInfo | URL) => {
        if (String(input).includes('/auth/refresh')) {
          return respond(200, {
            data: {
              tokens: { accessToken: tokenFor('user-a', 'rotated'), refreshToken: 'refresh-user-a-2' },
            },
          });
        }
        sends += 1;
        return sends === 1 ? respond(401, { message: 'Unauthorized' }) : respond(200, { data: [] });
      }) as unknown as typeof fetch;

      await apiClient.get('/customer/requests');

      expect(deps.dropCache).not.toHaveBeenCalled();
      expect(deps.navigate).not.toHaveBeenCalled();
    });

    it('does not fight a sign-in this tab made itself', async () => {
      setTokens(tokenFor('user-a'), 'refresh-user-a');
      const { deps } = started('/onboarding');
      // e.g. the login form on this tab installing user-b mid-request.
      respondWith401After(() => setTokens(tokenFor('user-b'), 'refresh-user-b'));

      const error = await apiClient.get('/users/me').catch((e: unknown) => e);

      expect((error as ApiError).code).toBe('SESSION_CHANGED');
      // Cache dropped for the account change; the page that signed in routes itself.
      expect(deps.dropCache).toHaveBeenCalledTimes(1);
      expect(deps.navigate).not.toHaveBeenCalled();
    });
  });
});
