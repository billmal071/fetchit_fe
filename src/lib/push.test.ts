import {
  urlBase64ToUint8Array,
  isPushSupported,
  subscriptionToBody,
  pushService,
  teardownPushSubscription,
} from './push';
import {
  installFakePushBrowser,
  settle,
  type FakePushBrowser,
} from '@/test-utils/fake-push-browser';

const originalFetch = global.fetch;

const buf = (...bytes: number[]) => new Uint8Array(bytes).buffer;

describe('lib/push helpers', () => {
  it('decodes base64url (with - and _, no padding)', () => {
    // "+/8=" in standard base64 -> bytes 0xfb 0xff
    expect(Array.from(urlBase64ToUint8Array('-_8'))).toEqual([0xfb, 0xff]);
    expect(Array.from(urlBase64ToUint8Array('AQID'))).toEqual([1, 2, 3]);
    expect(Array.from(urlBase64ToUint8Array('AQI'))).toEqual([1, 2]);
  });

  describe('isPushSupported', () => {
    afterEach(() => {
      delete (navigator as unknown as Record<string, unknown>).serviceWorker;
      delete (window as unknown as Record<string, unknown>).PushManager;
      delete (window as unknown as Record<string, unknown>).Notification;
    });

    it('is false when any API is missing', () => {
      expect(isPushSupported()).toBe(false);
      Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
      (window as unknown as Record<string, unknown>).PushManager = class {};
      expect(isPushSupported()).toBe(false);
    });

    it('is true when all three exist', () => {
      Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
      (window as unknown as Record<string, unknown>).PushManager = class {};
      (window as unknown as Record<string, unknown>).Notification = class {};
      expect(isPushSupported()).toBe(true);
    });
  });

  describe('subscriptionToBody', () => {
    const sub = (keys: Record<string, ArrayBuffer | null>) => ({
      endpoint: 'https://push.example/abc',
      getKey: (name: string) => keys[name] ?? null,
    });

    it('maps endpoint and base64url keys', () => {
      const body = subscriptionToBody(
        sub({ p256dh: buf(0xfb, 0xff), auth: buf(1, 2, 3) }) as never,
        'UA/1'
      );
      expect(body).toEqual({
        endpoint: 'https://push.example/abc',
        keys: { p256dh: '-_8', auth: 'AQID' },
        userAgent: 'UA/1',
      });
    });

    it('truncates a 600-char userAgent to 512 chars', () => {
      const body = subscriptionToBody(
        sub({ p256dh: buf(1), auth: buf(2) }) as never,
        'x'.repeat(600)
      );
      expect(body.userAgent).toHaveLength(512);
    });

    it('omits userAgent when not given and throws without keys', () => {
      expect(subscriptionToBody(sub({ p256dh: buf(1), auth: buf(2) }) as never)).not.toHaveProperty(
        'userAgent'
      );
      expect(() => subscriptionToBody(sub({ p256dh: buf(1) }) as never)).toThrow(/keys/);
    });
  });
});

describe('pushService', () => {
  let last: { url: string; init: RequestInit | undefined };

  beforeEach(() => {
    localStorage.setItem('accessToken', 'tok');
    last = { url: '', init: undefined };
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      last = { url: String(input), init };
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            success: true,
            message: 'ok',
            data: { enabled: true, publicKey: 'KEY' },
          }),
      } as Response;
    }) as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('GETs /push/config and unwraps data', async () => {
    await expect(pushService.getConfig()).resolves.toEqual({ enabled: true, publicKey: 'KEY' });
    expect(last.url).toMatch(/\/push\/config$/);
    expect(last.init?.method).toBe('GET');
  });

  it('POSTs the subscription body', async () => {
    const body = { endpoint: 'e', keys: { p256dh: 'a', auth: 'b' }, userAgent: 'ua' };
    await pushService.subscribe(body);
    expect(last.url).toMatch(/\/push\/subscriptions$/);
    expect(last.init?.method).toBe('POST');
    expect(JSON.parse(last.init?.body as string)).toEqual(body);
    expect((last.init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('DELETEs with the endpoint in the body', async () => {
    await pushService.unsubscribe('https://push.example/abc');
    expect(last.url).toMatch(/\/push\/subscriptions$/);
    expect(last.init?.method).toBe('DELETE');
    expect(JSON.parse(last.init?.body as string)).toEqual({ endpoint: 'https://push.example/abc' });
  });
});

describe('teardownPushSubscription (explicit logout)', () => {
  const originalFetch2 = global.fetch;
  let browser: FakePushBrowser;
  let fetchMock: jest.Mock;

  /** Install the browser with a live subscription owned by u1, and a backend that answers `deleteOk`. */
  async function setup(deleteOk = true) {
    browser = installFakePushBrowser();
    await browser.subscribe();
    localStorage.setItem('push:owner', 'u1');
    fetchMock = jest.fn(async () => ({
      ok: deleteOk,
      status: deleteOk ? 200 : 500,
      text: async () => JSON.stringify({ success: deleteOk, message: 'x' }),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
  }

  afterEach(() => {
    jest.useRealTimers();
    localStorage.clear();
    global.fetch = originalFetch2;
    browser.uninstall();
  });

  it('begins the removal before its first await', async () => {
    await setup();
    const tearingDown = teardownPushSubscription();
    expect(localStorage.getItem('push:cleanup')).not.toBeNull();
    expect(localStorage.getItem('push:owner')).toBeNull();
    expect(browser.current).not.toBeNull();
    await tearingDown;
  });

  it('DELETEs the endpoint and removes the browser subscription', async () => {
    await setup();
    localStorage.setItem('accessToken', 'tok');
    await teardownPushSubscription();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toMatch(/\/push\/subscriptions$/);
    expect(init.method).toBe('DELETE');
    expect(JSON.parse(String(init.body))).toEqual({ endpoint: 'https://push/e1' });
    expect(browser.current).toBeNull();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it('still removes the browser subscription and does not throw when the DELETE fails', async () => {
    await setup(false);
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(browser.current).toBeNull();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it("never sends the DELETE with a successor's credentials, and still removes the browser subscription", async () => {
    await setup();
    await teardownPushSubscription(3000, () => false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(browser.current).toBeNull();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it('removes the subscription even when the next account marked it as theirs mid-way', async () => {
    await setup();
    await teardownPushSubscription(3000, () => {
      localStorage.setItem('push:owner', 'user-b');
      return false;
    });
    expect(browser.current).toBeNull();
    expect(localStorage.getItem('push:owner')).toBeNull();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it('does not wait for the DELETE before removing the browser subscription', async () => {
    await setup();
    fetchMock.mockImplementation(() => new Promise(() => undefined)); // never answers
    jest.useFakeTimers();
    const tearingDown = teardownPushSubscription(3000);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(browser.current).toBeNull();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
    // Logout is released by the timeout, not by the DELETE.
    jest.advanceTimersByTime(3000);
    await expect(tearingDown).resolves.toBeUndefined();
  });

  it('leaves the flag for the next page load when the browser unsubscribe fails', async () => {
    await setup();
    browser.failUnsubscribe = true;
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(browser.current).not.toBeNull();
    expect(localStorage.getItem('push:cleanup')).not.toBeNull();
  });

  it('leaves the flag and sends nothing when the browser lookup fails', async () => {
    await setup();
    browser.failLookup = true;
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('push:cleanup')).not.toBeNull();
  });

  it('settles without touching the network when push is unsupported', async () => {
    await setup();
    browser.uninstall();
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });
});
