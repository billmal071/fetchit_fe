import { render, screen, waitFor } from '@testing-library/react';
import { SessionChangedError, setTokens } from '@/lib/api-client';
import OAuthCallbackPage from '../page';

const replace = jest.fn();
const startSession = jest.fn();
const getMe = jest.fn();
const markPending = jest.fn();

jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));
jest.mock('@/hooks/use-user', () => {
  const session = { startSession: (...args: unknown[]) => startSession(...args) };
  return { useSessionCache: () => session };
});
jest.mock('@/lib/user', () => ({ userService: { getMe: () => getMe() } }));
jest.mock('@/lib/onboarding', () => ({
  destinationAfterLogin: (user: { id: string }) => `/home/${user.id}`,
  markPending: (id: string) => markPending(id),
}));

/** An unsigned JWT-shaped token whose payload names `sub`. */
const tokenFor = (sub: string, tag = 'a') => `h.${btoa(JSON.stringify({ sub, tag }))}.s`;

const userA = { id: 'user-a' };
const userB = { id: 'user-b' };

const arriveAs = (sub: string, extra = '') => {
  window.location.hash = `#accessToken=${tokenFor(sub)}&refreshToken=refresh-${sub}${extra}`;
  return render(<OAuthCallbackPage />);
};

/** Another account finishes signing in (here or in another tab). */
const signInAsB = () => setTokens(tokenFor('user-b'), 'refresh-user-b');

const expectUserBSignedIn = () => {
  expect(localStorage.getItem('accessToken')).toBe(tokenFor('user-b'));
  expect(localStorage.getItem('refreshToken')).toBe('refresh-user-b');
  expect(document.cookie).toContain(`accessToken=${tokenFor('user-b')}`);
};

beforeEach(() => {
  localStorage.clear();
  document.cookie = 'accessToken=; path=/; max-age=0';
  jest.clearAllMocks();
});

describe('OAuthCallbackPage', () => {
  it('installs the tokens, strips them from the address bar and routes on the account', async () => {
    getMe.mockResolvedValueOnce(userA);
    arriveAs('user-a', '&isNewUser=true');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/home/user-a'));
    expect(window.location.hash).toBe('');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-user-a');
    expect(startSession).toHaveBeenLastCalledWith(userA);
    expect(markPending).toHaveBeenCalledWith('user-a');
  });

  it('clears its own tokens and reports the failure when the account cannot be loaded', async () => {
    getMe.mockRejectedValueOnce(new Error('503'));
    arriveAs('user-a');

    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn't load your account/i);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
    expect(replace).not.toHaveBeenCalled();
  });

  it('still clears them after its own tokens were rotated by a refresh', async () => {
    getMe.mockImplementationOnce(async () => {
      setTokens(tokenFor('user-a', 'rotated'), 'refresh-user-a-2');
      throw new Error('503');
    });
    arriveAs('user-a');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('refreshToken')).toBeNull();
  });

  it("leaves a newer account's session alone when its own /users/me is refused", async () => {
    // user-b signs in while user-a's /users/me is in flight; the API client
    // refuses to replay it and throws SessionChangedError.
    getMe
      .mockImplementationOnce(async () => {
        signInAsB();
        throw new SessionChangedError('/users/me');
      })
      .mockResolvedValueOnce(userB);
    arriveAs('user-a', '&isNewUser=true');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/home/user-b'));
    expectUserBSignedIn();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(startSession).toHaveBeenLastCalledWith(userB);
    expect(startSession).not.toHaveBeenCalledWith(userA);
    // isNewUser described user-a's sign-in, not the account signed in now.
    expect(markPending).not.toHaveBeenCalled();
  });

  it("leaves a newer account's session alone on any other failure too", async () => {
    getMe
      .mockImplementationOnce(async () => {
        signInAsB();
        throw new Error('503');
      })
      .mockRejectedValueOnce(new Error('503'));
    arriveAs('user-a');

    // Even the follow-up read failing does not clear credentials it does not own.
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expectUserBSignedIn();
  });

  it('does not seed the cache with its own account once another one is signed in', async () => {
    getMe
      .mockImplementationOnce(async () => {
        signInAsB();
        return userA;
      })
      .mockResolvedValueOnce(userB);
    arriveAs('user-a');

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/home/user-b'));
    expectUserBSignedIn();
    expect(startSession).not.toHaveBeenCalledWith(userA);
    expect(replace).not.toHaveBeenCalledWith('/home/user-a');
  });

  it('does not touch an existing session when the callback carries no tokens', async () => {
    signInAsB();
    window.location.hash = '';
    render(<OAuthCallbackPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/did not complete/i);
    expectUserBSignedIn();
    expect(getMe).not.toHaveBeenCalled();
  });
});
