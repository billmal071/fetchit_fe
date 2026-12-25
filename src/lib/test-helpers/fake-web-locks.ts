/**
 * In-memory stand-in for `navigator.locks` (jsdom has none). Exclusive locks
 * only: requests for a name are granted one at a time, in the order they were
 * made, and a lock is held until its callback's result settles. Grants are
 * asynchronous, as in a browser.
 *
 * It models one lock manager shared by every tab. A test plays "another tab"
 * with `hold()`, and by writing to localStorage directly.
 */
type LockCallback = (lock: { name: string; mode: 'exclusive' }) => unknown;

export interface FakeWebLocks {
  /** Every lock name requested, in request order. */
  requested: string[];
  /** True while a callback for `name` is running or waiting on its result. */
  isHeld(name: string): boolean;
  /** Take the lock as another tab would. Resolves, once granted, with the release function. */
  hold(name: string): Promise<() => void>;
  uninstall(): void;
}

export function installFakeWebLocks(): FakeWebLocks {
  const queues = new Map<string, Array<() => Promise<void>>>();
  const held = new Set<string>();
  const requested: string[] = [];

  const grantNext = (name: string) => {
    if (held.has(name)) return;
    const next = queues.get(name)?.shift();
    if (!next) return;
    held.add(name);
    void Promise.resolve()
      .then(next)
      .finally(() => {
        held.delete(name);
        grantNext(name);
      });
  };

  const request = (name: string, optionsOrCallback: unknown, maybeCallback?: LockCallback) => {
    const callback = (maybeCallback ?? optionsOrCallback) as LockCallback;
    requested.push(name);
    return new Promise((resolve, reject) => {
      const queue = queues.get(name) ?? [];
      queues.set(name, queue);
      queue.push(async () => {
        try {
          resolve(await callback({ name, mode: 'exclusive' }));
        } catch (error) {
          reject(error);
        }
      });
      grantNext(name);
    });
  };

  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });

  return {
    requested,
    isHeld: (name) => held.has(name),
    hold: (name) =>
      new Promise((granted) => {
        void request(name, () => new Promise<void>((release) => granted(release)));
      }),
    uninstall: () => {
      delete (navigator as unknown as Record<string, unknown>).locks;
    },
  };
}
