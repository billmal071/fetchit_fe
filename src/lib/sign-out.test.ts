/** @jest-environment jsdom */
import { apiClient, setTokens } from './api-client';
import { signOutOfSession } from './sign-out';

const logout = jest.fn();
const teardownPushSubscription = jest.fn();
const clearOnboardingDrafts = jest.fn();
const clearOnboardedMarker = jest.fn();

jest.mock('@/lib/auth', () => ({ authService: { logout: () => logout() } }));
jest.mock('@/lib/push', () => ({
  teardownPushSubscription: (...args: unknown[]) => teardownPushSubscription(...args),
}));
jest.mock('@/lib/onboarding-draft', () => ({
  ...jest.requireActual('@/lib/onboarding-draft'),
  clearOnboardingDrafts: () => clearOnboardingDrafts(),
}));
jest.mock('@/lib/onboarding', () => ({ clearOnboardedMarker: () => clearOnboardedMarker() }));

/** An unsigned JWT-shaped token whose payload names `sub`. */
const tokenFor = (sub: string, tag = 'a') => `h.${btoa(JSON.stringify({ sub, tag }))}.s`;
const signInAsB = () => setTokens(tokenFor('user-b'), 'refresh-user-b');
const expectUserBSignedIn = () => {
  expect(localStorage.getItem('accessToken')).toBe(tokenFor('user-b'));
  expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b');
  expect(document.cookie).toContain(`accessToken=${tokenFor('user-b')}`);
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  teardownPushSubscription.mockResolvedValue(undefined);
  logout.mockResolvedValue(undefined);
  setTokens(tokenFor('user-a'), 'refresh-user-a');
});

afterEach(() => jest.restoreAllMocks());

describe('signOutOfSession', () => {
  it('revokes the session and clears its credentials and drafts', async () => {
    await signOutOfSession();

    expect(logout).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(clearOnboardingDrafts).toHaveBeenCalledTimes(1);
    expect(clearOnboardedMarker).toHaveBeenCalledTimes(1);
  });

  it('clears the credentials even when the backend logout fails', async () => {
    logout.mockRejectedValueOnce(new Error('503'));

    await expect(signOutOfSession()).resolves.toBeUndefined();

    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it('still clears a session whose tokens were rotated during the logout', async () => {
    logout.mockImplementationOnce(async () => {
      setTokens(tokenFor('user-a', 'rotated'), 'refresh-user-a-2');
    });

    await signOutOfSession();

    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  describe('when the stored tokens name no account', () => {
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    /** A refresh token with no readable access token: the claim has no user id. */
    const storeUnreadableSession = () => {
      localStorage.clear();
      localStorage.setItem('accessToken', 'undefined');
      localStorage.setItem('refreshToken', 'opaque-r1');
    };

    /** The API: 401 for the token-less call, then a rotation of the refresh token. */
    const mockRotatingApi = () => {
      let sends = 0;
      global.fetch = jest.fn(async (input: RequestInfo | URL) => {
        const respond = (status: number, body: unknown) => ({
          ok: status < 300,
          status,
          json: async () => body,
          text: async () => JSON.stringify(body),
        });
        if (String(input).includes('/auth/refresh')) {
          return respond(200, {
            data: { tokens: { accessToken: tokenFor('user-a', 'rotated'), refreshToken: 'opaque-r2' } },
          });
        }
        sends += 1;
        return sends === 1 ? respond(401, { message: 'Unauthorized' }) : respond(200, {});
      }) as unknown as typeof fetch;
    };

    it('still signs out after its own push teardown rotated the tokens', async () => {
      storeUnreadableSession();
      mockRotatingApi();
      let ownedAfterRotation: boolean | undefined;
      teardownPushSubscription.mockImplementationOnce(async (_timeout, owned: () => boolean) => {
        // The teardown's authenticated DELETE: 401, refresh, replay.
        await apiClient.deleteWithBody('/push/subscriptions', { endpoint: 'e1' });
        expect(localStorage.getItem('refreshToken')).toBe('opaque-r2');
        ownedAfterRotation = owned();
      });

      await signOutOfSession();

      expect(ownedAfterRotation).toBe(true);
      expect(logout).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('accessToken')).toBeNull();
      expect(localStorage.getItem('refreshToken')).toBeNull();
      expect(clearOnboardedMarker).toHaveBeenCalledTimes(1);
    });

    it('still leaves a different account that signed in after that rotation', async () => {
      storeUnreadableSession();
      mockRotatingApi();
      teardownPushSubscription.mockImplementationOnce(async () => {
        await apiClient.deleteWithBody('/push/subscriptions', { endpoint: 'e1' });
        signInAsB();
      });

      await signOutOfSession();

      expect(logout).not.toHaveBeenCalled();
      expectUserBSignedIn();
    });

    it('leaves tokens replaced from another tab, which it cannot tell from another account', async () => {
      storeUnreadableSession();
      teardownPushSubscription.mockImplementationOnce(async () => {
        localStorage.setItem('accessToken', 'undefined');
        localStorage.setItem('refreshToken', 'opaque-from-elsewhere');
      });

      await signOutOfSession();

      expect(logout).not.toHaveBeenCalled();
      expect(localStorage.getItem('refreshToken')).toBe('opaque-from-elsewhere');
    });

    it('recognises its account from the refresh token when only the access token is unreadable', async () => {
      localStorage.clear();
      localStorage.setItem('accessToken', 'undefined');
      localStorage.setItem('refreshToken', tokenFor('user-a', 'refresh'));
      teardownPushSubscription.mockImplementationOnce(async () => {
        // Another tab refreshed the same account.
        localStorage.setItem('accessToken', tokenFor('user-a', 'rotated'));
        localStorage.setItem('refreshToken', tokenFor('user-a', 'refresh-2'));
      });

      await signOutOfSession();

      expect(logout).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('refreshToken')).toBeNull();
    });
  });

  it('lets the push teardown run only while the session is still the one being signed out', async () => {
    let stillOwned!: () => boolean;
    teardownPushSubscription.mockImplementationOnce(async (_timeout, owned: () => boolean) => {
      stillOwned = owned;
      expect(owned()).toBe(true);
      // A rotation of the same account does not end the teardown.
      setTokens(tokenFor('user-a', 'rotated'), 'refresh-user-a-2');
      expect(owned()).toBe(true);
      signInAsB();
      expect(owned()).toBe(false);
    });

    await signOutOfSession();

    expect(stillOwned()).toBe(false);
    expectUserBSignedIn();
  });

  it('does not revoke or clear a session another account started before the logout was sent', async () => {
    teardownPushSubscription.mockImplementationOnce(async () => signInAsB());

    await signOutOfSession();

    // The logout request would have gone out with user-b's token.
    expect(logout).not.toHaveBeenCalled();
    expectUserBSignedIn();
    expect(clearOnboardingDrafts).not.toHaveBeenCalled();
    expect(clearOnboardedMarker).not.toHaveBeenCalled();
  });

  it.each([
    ['succeeds', async () => signInAsB()],
    [
      'fails',
      async () => {
        signInAsB();
        throw new Error('401');
      },
    ],
  ] as const)(
    'does not clear a session another account started while the logout was in flight and it %s',
    async (_case, respond) => {
      logout.mockImplementationOnce(respond);

      await signOutOfSession();

      expectUserBSignedIn();
      expect(clearOnboardingDrafts).not.toHaveBeenCalled();
    }
  );
});
