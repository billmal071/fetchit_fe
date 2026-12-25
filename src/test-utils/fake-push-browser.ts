/**
 * A stateful stand-in for the browser half of Web Push, for tests: one
 * registration holding at most one subscription, shared by every "tab"
 * (module instance) in the test, like the real thing.
 */
export interface FakePushSubscription {
  endpoint: string;
  getKey: () => ArrayBuffer;
  unsubscribe: () => Promise<boolean>;
}

export interface FakePushBrowser {
  /** The subscription the browser holds right now. */
  current: FakePushSubscription | null;
  /** Make the next lookups / unsubscribes reject. */
  failLookup: boolean;
  failUnsubscribe: boolean;
  /** Unsubscribe resolves but the subscription stays (a browser that lied). */
  stickyUnsubscribe: boolean;
  /** When set, unsubscribe waits for this before acting. */
  holdUnsubscribe: Promise<unknown> | null;
  lookups: number;
  unsubscribes: number;
  permission: string;
  /** What a tab's `pushManager.subscribe()` does. */
  subscribe: () => Promise<FakePushSubscription>;
  uninstall: () => void;
}

export function installFakePushBrowser(): FakePushBrowser {
  let created = 0;
  const browser: FakePushBrowser = {
    current: null,
    failLookup: false,
    failUnsubscribe: false,
    stickyUnsubscribe: false,
    holdUnsubscribe: null,
    lookups: 0,
    unsubscribes: 0,
    permission: 'granted',
    async subscribe() {
      created += 1;
      const subscription: FakePushSubscription = {
        endpoint: `https://push/e${created}`,
        getKey: () => new Uint8Array([1]).buffer,
        async unsubscribe() {
          await browser.holdUnsubscribe;
          if (browser.failUnsubscribe) throw new Error('unsubscribe failed');
          browser.unsubscribes += 1;
          if (!browser.stickyUnsubscribe && browser.current === subscription) browser.current = null;
          return true;
        },
      };
      browser.current = subscription;
      return subscription;
    },
    uninstall() {
      const globals = window as unknown as Record<string, unknown>;
      delete (navigator as unknown as Record<string, unknown>).serviceWorker;
      delete globals.PushManager;
      delete globals.Notification;
    },
  };
  const registration = {
    pushManager: {
      async getSubscription() {
        browser.lookups += 1;
        if (browser.failLookup) throw new Error('lookup failed');
        return browser.current;
      },
      subscribe: () => browser.subscribe(),
    },
  };
  Object.defineProperty(navigator, 'serviceWorker', {
    value: {
      getRegistration: async () => registration,
      register: async () => registration,
      ready: Promise.resolve(registration),
    },
    configurable: true,
  });
  const globals = window as unknown as Record<string, unknown>;
  globals.PushManager = class {};
  globals.Notification = Object.defineProperty(
    Object.assign(class {}, { requestPermission: async () => browser.permission }),
    'permission',
    { get: () => browser.permission }
  );
  return browser;
}

/** An unsigned JWT-shaped token whose payload names `sub`. */
export const tokenFor = (sub: string, tag = 'a'): string =>
  `h.${btoa(JSON.stringify({ sub, tag }))}.s`;

/** Sign `sub` in the way another tab would: straight into the shared storage. */
export function storeSessionFor(sub: string): void {
  localStorage.setItem('accessToken', tokenFor(sub));
  localStorage.setItem('refreshToken', `refresh-${sub}`);
}

/** Let pending promise chains (not timers) run to completion. */
export const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};
