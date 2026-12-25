import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { SessionWatch } from '../session-watch';
import { setTokens } from '@/lib/api-client';
import {
  installFakePushBrowser,
  settle,
  type FakePushBrowser,
} from '@/test-utils/fake-push-browser';

/** An unsigned JWT-shaped token whose payload names `sub`. */
const tokenFor = (sub: string, tag = 'a') => `h.${btoa(JSON.stringify({ sub, tag }))}.s`;

/** Another tab's write: storage changes, then this tab hears the `storage` event. */
const otherTab = {
  set(key: string, value: string) {
    localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage }));
  },
  remove(key: string) {
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: null, storageArea: localStorage }));
  },
  signIn(sub: string, tag = 'a') {
    otherTab.set('accessToken', tokenFor(sub, tag));
    otherTab.set('refreshToken', `refresh-${sub}-${tag}`);
  },
  signOut() {
    otherTab.remove('accessToken');
    otherTab.remove('refreshToken');
  },
};

const navigate = jest.fn();

const mount = () => {
  const client = new QueryClient();
  client.setQueryData(['user', 'me'], { id: 'user-a', role: 'ADMIN' });
  client.setQueryData(['admin', 'handyman-review', 'p1'], { user: { email: 'ada@example.com' } });
  const view = render(
    <QueryClientProvider client={client}>
      <SessionWatch navigate={navigate} />
    </QueryClientProvider>
  );
  return { client, ...view };
};

beforeEach(() => {
  navigate.mockClear();
  localStorage.clear();
  localStorage.setItem('accessToken', tokenFor('user-a'));
  localStorage.setItem('refreshToken', 'refresh-user-a-a');
  window.history.replaceState(null, '', '/admin/verifications/p1');
});

describe('SessionWatch', () => {
  it("clears this tab's cache and requests one full navigation when another account signs in elsewhere", () => {
    const { client } = mount();

    otherTab.signIn('user-b');

    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/onboarding');
  });

  it('does nothing when the same account rotates its tokens in another tab', () => {
    const { client } = mount();

    otherTab.signIn('user-a', 'rotated');

    expect(client.getQueryData(['user', 'me'])).toEqual({ id: 'user-a', role: 'ADMIN' });
    expect(client.getQueryData(['admin', 'handyman-review', 'p1'])).toBeDefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('clears the cache and goes to login when the session is signed out in another tab', () => {
    const { client } = mount();

    otherTab.signOut();

    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('ignores storage events for other keys', () => {
    const { client } = mount();

    // The tokens changed, but no event for them has arrived.
    localStorage.setItem('accessToken', tokenFor('user-b'));
    otherTab.set('theme', 'dark');

    expect(client.getQueryData(['user', 'me'])).toBeDefined();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('catches up when the tab becomes visible after missing the event', () => {
    mount();
    localStorage.setItem('accessToken', tokenFor('user-b'));
    localStorage.setItem('refreshToken', 'refresh-user-b-a');

    document.dispatchEvent(new Event('visibilitychange'));

    expect(navigate).toHaveBeenCalledWith('/onboarding');
  });

  describe('the browser push subscription', () => {
    let browser: FakePushBrowser;
    beforeEach(async () => {
      browser = installFakePushBrowser();
      await browser.subscribe();
      localStorage.setItem('push:owner', 'user-a');
    });
    afterEach(() => browser.uninstall());

    const loaded = async () => {
      const view = mount();
      await act(settle);
      return view;
    };

    it('is kept on load when its marker names the signed-in account (bare id, as older builds wrote it)', async () => {
      await loaded();
      expect(browser.current).not.toBeNull();
      expect(browser.unsubscribes).toBe(0);
      expect(localStorage.getItem('push:owner')).toBe('user-a');
    });

    it('is removed on load when its marker names a different account', async () => {
      localStorage.setItem('push:owner', 'user-b');
      await loaded();
      expect(browser.current).toBeNull();
    });

    it('is removed on load when it has no marker', async () => {
      localStorage.removeItem('push:owner');
      await loaded();
      expect(browser.current).toBeNull();
    });

    it('is removed on load when nobody is signed in', async () => {
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      await loaded();
      expect(browser.current).toBeNull();
    });

    it('is removed on the next page load after an unfinished removal, wherever that is (here: the onboarding picker)', async () => {
      window.history.replaceState(null, '', '/onboarding');
      localStorage.setItem('push:cleanup', '1');
      await loaded();
      expect(browser.current).toBeNull();
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });

    it('is removed when another account takes over in another tab', async () => {
      await loaded();
      otherTab.signIn('user-b');
      await act(settle);
      expect(browser.current).toBeNull();
      expect(localStorage.getItem('push:owner')).toBeNull();
    });

    it('is removed when another account signs in from this tab', async () => {
      window.history.replaceState(null, '', '/login');
      await loaded();
      act(() => setTokens(tokenFor('user-b'), 'refresh-user-b-a'));
      await act(settle);
      expect(browser.current).toBeNull();
    });

    it('is removed when the session is signed out in another tab', async () => {
      await loaded();
      otherTab.signOut();
      await act(settle);
      expect(browser.current).toBeNull();
    });

    it('is re-checked when the tab becomes visible', async () => {
      await loaded();
      // A removal another tab flagged and could not finish, while this one was hidden.
      localStorage.setItem('push:cleanup', '1');
      document.dispatchEvent(new Event('visibilitychange'));
      await act(settle);
      expect(browser.current).toBeNull();
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });

    it('survives a token rotation of the same account', async () => {
      await loaded();
      otherTab.signIn('user-a', 'rotated');
      await act(settle);
      expect(browser.current).not.toBeNull();
    });
  });

  it('stops listening when unmounted', () => {
    const { unmount } = mount();
    unmount();

    otherTab.signIn('user-b');

    expect(navigate).not.toHaveBeenCalled();
  });
});
