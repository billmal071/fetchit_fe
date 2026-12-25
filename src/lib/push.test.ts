import {
  urlBase64ToUint8Array,
  isPushSupported,
  subscriptionToBody,
  pushService,
  teardownPushSubscription,
} from './push';
import { PUSH_LOCK_NAME, getPushSessionMark, setPushOwner } from './push-session';
import { installFakeWebLocks } from './test-helpers/fake-web-locks';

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

describe('teardownPushSubscription', () => {
  const originalFetch2 = global.fetch;
  afterEach(() => {
    localStorage.clear();
    global.fetch = originalFetch2;
    delete (navigator as unknown as Record<string, unknown>).serviceWorker;
    delete (window as unknown as Record<string, unknown>).PushManager;
    delete (window as unknown as Record<string, unknown>).Notification;
  });

  function setup(deleteOk: boolean) {
    const unsubscribe = jest.fn().mockResolvedValue(true);
    const sub = { endpoint: 'https://push/e1', unsubscribe };
    Object.defineProperty(navigator, 'serviceWorker', {
      value: {
        getRegistration: jest
          .fn()
          .mockResolvedValue({ pushManager: { getSubscription: async () => sub } }),
      },
      configurable: true,
    });
    (window as unknown as Record<string, unknown>).PushManager = class {};
    (window as unknown as Record<string, unknown>).Notification = class {};
    const fetchMock = jest.fn(async () => ({
      ok: deleteOk,
      status: deleteOk ? 200 : 500,
      text: async () => JSON.stringify({ success: deleteOk, message: 'x' }),
    }));
    global.fetch = fetchMock as unknown as typeof fetch;
    return { unsubscribe, fetchMock };
  }

  it('clears the push owner', async () => {
    localStorage.setItem('push:owner', 'u1');
    setup(true);
    await teardownPushSubscription();
    expect(localStorage.getItem('push:owner')).toBeNull();
  });

  it('records the session end before any async step, so an enable in flight cannot finish as the outgoing account', async () => {
    setup(true);
    const before = getPushSessionMark();
    const tearingDown = teardownPushSubscription();
    expect(getPushSessionMark()).not.toBe(before);
    await tearingDown;
  });

  it('DELETEs the endpoint then unsubscribes in the browser', async () => {
    localStorage.setItem('accessToken', 'tok');
    const { unsubscribe, fetchMock } = setup(true);
    await teardownPushSubscription();
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toMatch(/\/push\/subscriptions$/);
    expect(init.method).toBe('DELETE');
    expect(JSON.parse(String(init.body))).toEqual({ endpoint: 'https://push/e1' });
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('still unsubscribes and does not throw when the DELETE fails', async () => {
    const { unsubscribe } = setup(false);
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('sends no DELETE but still unsubscribes the browser once another account owns the session', async () => {
    const { unsubscribe, fetchMock } = setup(true);
    // The successor signed in before the ownership check and has not enabled push.
    await teardownPushSubscription(3000, () => false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it('leaves the browser subscription alone once the successor adopted the endpoint', async () => {
    localStorage.setItem('push:owner', 'user-a');
    const { unsubscribe, fetchMock } = setup(true);
    // user-b signs in and enables push (reusing this subscription) mid-teardown.
    await teardownPushSubscription(3000, () => {
      localStorage.setItem('push:owner', 'user-b');
      return false;
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(unsubscribe).not.toHaveBeenCalled();
    expect(localStorage.getItem('push:owner')).toBe('user-b');
    expect(localStorage.getItem('push:cleanup')).toBeNull();
  });

  it('leaves the browser subscription alone while the successor is enabling push', async () => {
    const { unsubscribe } = setup(true);
    await teardownPushSubscription(3000, () => {
      localStorage.setItem('push:enabling', `user-b:${Date.now()}:tabc123`);
      return false;
    });
    expect(unsubscribe).not.toHaveBeenCalled();
  });

  it('still unsubscribes when the session changes hands during the DELETE', async () => {
    const { unsubscribe, fetchMock } = setup(true);
    // Owned when the DELETE is sent, taken over before it returns.
    const stillOwned = jest.fn(() => fetchMock.mock.calls.length === 0);
    await teardownPushSubscription(3000, stillOwned);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  describe('a DELETE that outlives the timeout', () => {
    const slowDelete = async () => {
      const { unsubscribe, fetchMock } = setup(true);
      let finishDelete!: () => void;
      fetchMock.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishDelete = () =>
              resolve({
                ok: true,
                status: 200,
                text: async () => JSON.stringify({ success: true }),
              });
          }) as never
      );
      await teardownPushSubscription(5, () => true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      // Logout already returned, with the browser half still owed.
      expect(unsubscribe).not.toHaveBeenCalled();
      expect(localStorage.getItem('push:cleanup')).toBe('1');
      const finish = async () => {
        finishDelete();
        await new Promise((resolve) => setTimeout(resolve, 0));
      };
      return { unsubscribe, finish };
    };

    it('finishes the browser unsubscribe when nobody adopted the endpoint', async () => {
      const { unsubscribe, finish } = await slowDelete();
      await finish();
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });

    it('keeps the subscription the next account adopted in the meantime', async () => {
      const { unsubscribe, finish } = await slowDelete();
      // As this build records it: for this endpoint, stamped with the session after the logout.
      setPushOwner('user-b', 'https://push/e1');
      await finish();
      expect(unsubscribe).not.toHaveBeenCalled();
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });
  });

  it('leaves the cleanup flag for the next page load when the browser unsubscribe fails', async () => {
    const { unsubscribe } = setup(true);
    unsubscribe.mockRejectedValueOnce(new Error('InvalidStateError'));
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
    expect(localStorage.getItem('push:cleanup')).toBe('1');
  });

  it('is a no-op when push is unsupported', async () => {
    await expect(teardownPushSubscription()).resolves.toBeUndefined();
  });

  describe('with the Web Locks API', () => {
    let locks: ReturnType<typeof installFakeWebLocks>;
    beforeEach(() => {
      locks = installFakeWebLocks();
    });
    afterEach(() => locks.uninstall());

    it('DELETEs, unsubscribes and settles the cleanup', async () => {
      localStorage.setItem('push:owner', 'u1');
      const { unsubscribe, fetchMock } = setup(true);
      await teardownPushSubscription();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('push:owner')).toBeNull();
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });

    it('sends the DELETE without waiting for another tab, and leaves the browser half to the lock', async () => {
      const { unsubscribe, fetchMock } = setup(true);
      const release = await locks.hold(PUSH_LOCK_NAME);
      await teardownPushSubscription(20);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(unsubscribe).not.toHaveBeenCalled();
      expect(localStorage.getItem('push:cleanup')).toBe('1');

      // The other tab was an enable recording its owner. It was already in
      // its critical section when the logout began, so it belongs to the
      // session that ended, not to a successor.
      localStorage.setItem('push:owner', 'user-a');
      release();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(localStorage.getItem('push:owner')).toBeNull();
      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(localStorage.getItem('push:cleanup')).toBeNull();
    });
  });
});
