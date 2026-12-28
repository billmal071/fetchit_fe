/**
 * Regression: the browser push subscription belongs to the user who made it
 * and must not outlive that user's session on a shared browser.
 */
import { clearTokens, readStoredSession, setTokens } from './api-client';
import { getPushOwner, isPushCleanupPending, setPushOwner } from './push-session';
import {
  installFakePushBrowser,
  settle,
  tokenFor,
  type FakePushBrowser,
} from '@/test-utils/fake-push-browser';

let browser: FakePushBrowser;

beforeEach(() => {
  localStorage.clear();
  browser = installFakePushBrowser();
});

afterEach(() => browser.uninstall());

describe('clearTokens (logout, expiry, a failed refresh)', () => {
  it('begins the push removal in the same tick as the tokens go', async () => {
    setTokens(tokenFor('a'), 'refresh-a');
    await browser.subscribe();
    setPushOwner('a');

    clearTokens();

    expect(readStoredSession().present).toBe(false);
    expect(isPushCleanupPending()).toBe(true);
    expect(getPushOwner()).toBeNull();
  });

  it('A enables, A session expires, B logs in: no browser subscription is left behind', async () => {
    setTokens(tokenFor('a'), 'refresh-a');
    await browser.subscribe();
    setPushOwner('a');

    clearTokens();
    await settle();
    setTokens(tokenFor('b'), 'refresh-b');

    expect(browser.current).toBeNull();
    expect(getPushOwner()).toBeNull();
    expect(isPushCleanupPending()).toBe(false);
  });

  it('closes the notifications A was shown, so B cannot read them', async () => {
    setTokens(tokenFor('a'), 'refresh-a');
    await browser.subscribe();
    setPushOwner('a');
    browser.show('A: your job was accepted');

    clearTokens();
    await settle();
    setTokens(tokenFor('b'), 'refresh-b');

    expect(browser.shown).toEqual([]);
  });

  it('keeps the flag for the next page load when the browser refuses to unsubscribe', async () => {
    await browser.subscribe();
    setPushOwner('a');
    browser.failUnsubscribe = true;

    expect(() => clearTokens()).not.toThrow();
    await settle();

    expect(isPushCleanupPending()).toBe(true);
  });
});
