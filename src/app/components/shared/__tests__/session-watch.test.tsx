import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { SessionWatch } from '../session-watch';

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

  describe('a push teardown a logout left unfinished', () => {
    const unsubscribe = jest.fn().mockResolvedValue(true);
    beforeEach(() => {
      unsubscribe.mockClear();
      Object.defineProperty(navigator, 'serviceWorker', {
        value: {
          getRegistration: jest.fn().mockResolvedValue({
            pushManager: { getSubscription: jest.fn().mockResolvedValue({ unsubscribe }) },
          }),
        },
        configurable: true,
      });
      (window as unknown as Record<string, unknown>).PushManager = class {};
      (window as unknown as Record<string, unknown>).Notification = class {};
    });
    afterEach(() => {
      delete (navigator as unknown as Record<string, unknown>).serviceWorker;
      delete (window as unknown as Record<string, unknown>).PushManager;
      delete (window as unknown as Record<string, unknown>).Notification;
    });

    it('is finished on the next page load, wherever that is (here: the onboarding picker)', async () => {
      window.history.replaceState(null, '', '/onboarding');
      localStorage.setItem('push:cleanup', '1');
      mount();
      await waitFor(() => expect(unsubscribe).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(localStorage.getItem('push:cleanup')).toBeNull());
    });

    it('touches nothing when no cleanup is pending', async () => {
      mount();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(unsubscribe).not.toHaveBeenCalled();
    });
  });

  it('stops listening when unmounted', () => {
    const { unmount } = mount();
    unmount();

    otherTab.signIn('user-b');

    expect(navigate).not.toHaveBeenCalled();
  });
});
