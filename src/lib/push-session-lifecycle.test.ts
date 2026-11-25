/**
 * Regression: the browser push subscription belongs to the user who made it
 * and must not outlive that user's session on a shared browser.
 */
import { clearTokens } from './api-client';
import { getPushOwner, setPushOwner, endPushSession } from './push-session';

jest.mock('./push-session', () => {
  const actual = jest.requireActual('./push-session');
  return { ...actual, endPushSession: jest.fn(actual.endPushSession) };
});

function setupBrowser() {
  let subscription: { unsubscribe: jest.Mock } | null = null;
  const unsubscribe = jest.fn(async () => {
    subscription = null;
    return true;
  });
  const pushManager = {
    getSubscription: jest.fn(async () => subscription),
    subscribe: jest.fn(async () => {
      subscription = { unsubscribe };
      return subscription;
    }),
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    value: { getRegistration: jest.fn(async () => ({ pushManager })) },
    configurable: true,
  });
  (window as unknown as Record<string, unknown>).PushManager = class {};
  (window as unknown as Record<string, unknown>).Notification = class {};
  return { pushManager, unsubscribe };
}

afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
  delete (navigator as unknown as Record<string, unknown>).serviceWorker;
  delete (window as unknown as Record<string, unknown>).PushManager;
  delete (window as unknown as Record<string, unknown>).Notification;
});

describe('clearTokens', () => {
  it('ends the push session', () => {
    const spy = endPushSession as jest.Mock;
    spy.mockClear();
    clearTokens();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('clears the push owner', () => {
    setPushOwner('a');
    clearTokens();
    expect(getPushOwner()).toBeNull();
  });
});

describe('A enables, A session expires, B logs in', () => {
  it('leaves no browser subscription behind', async () => {
    const { pushManager } = setupBrowser();
    // A enables push
    await pushManager.subscribe();
    setPushOwner('a');
    expect(await pushManager.getSubscription()).not.toBeNull();

    // A's session expires: refresh failure / endSession path calls clearTokens
    clearTokens();
    await new Promise((r) => setTimeout(r, 0));

    // B logs in on the same browser
    expect(await pushManager.getSubscription()).toBeNull();
    expect(getPushOwner()).toBeNull();
    endPushSession(); // idempotent
  });
});
