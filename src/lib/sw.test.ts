/** Exercises public/sw.js by evaluating it against a fake service-worker scope. */
import fs from 'fs';
import path from 'path';

const ORIGIN = 'https://app.test';
const source = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');

type Handler = (event: Record<string, unknown>) => void;

function loadWorker() {
  const handlers: Record<string, Handler> = {};
  const showNotification = jest.fn().mockResolvedValue(undefined);
  const openWindow = jest.fn().mockResolvedValue(null);
  const matchAll = jest.fn().mockResolvedValue([]);
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, fn: Handler) => {
      handlers[type] = fn;
    },
    skipWaiting: jest.fn(),
    registration: { showNotification },
    clients: { claim: jest.fn(), matchAll, openWindow },
  };
  new Function('self', source)(self);
  return { handlers, showNotification, openWindow, matchAll };
}

function pushEvent(data: unknown) {
  const waitUntil = jest.fn();
  return { event: { data, waitUntil }, waitUntil };
}

describe('sw.js push', () => {
  it('shows title/body/tag and data.url from valid JSON', () => {
    const { handlers, showNotification } = loadWorker();
    const { event } = pushEvent({
      json: () => ({ title: 'Hi', body: 'There', tag: 't1', url: '/orders/1?x=1#h' }),
    });
    handlers.push(event);
    expect(showNotification).toHaveBeenCalledWith('Hi', {
      body: 'There',
      tag: 't1',
      data: { url: '/orders/1?x=1#h' },
    });
  });

  it('falls back when there is no payload', () => {
    const { handlers, showNotification } = loadWorker();
    handlers.push(pushEvent(null).event);
    expect(showNotification).toHaveBeenCalledWith('FetchIt', {
      body: 'You have a new notification.',
      data: { url: '/' },
    });
  });

  it.each([
    [
      'malformed JSON',
      {
        json: () => {
          throw new SyntaxError('bad');
        },
      },
    ],
    ['a null payload', { json: () => null }],
    ['a non-object payload', { json: () => 'str' }],
    ['empty fields', { json: () => ({ title: '', body: 5 }) }],
  ])('still shows a fallback notification for %s', (_n, data) => {
    const { handlers, showNotification } = loadWorker();
    handlers.push(pushEvent(data).event);
    expect(showNotification).toHaveBeenCalledTimes(1);
    const [title, options] = showNotification.mock.calls[0];
    expect(title).toBe('FetchIt');
    expect(options.body).toBe('You have a new notification.');
    expect(options.data.url).toBe('/');
  });

  it('sanitises an unsafe url in the payload', () => {
    const { handlers, showNotification } = loadWorker();
    handlers.push(pushEvent({ json: () => ({ title: 'x', url: '//evil.com' }) }).event);
    expect(showNotification.mock.calls[0][1].data.url).toBe('/');
  });
});

describe('sw.js notificationclick', () => {
  async function click(url: unknown, hasData = true) {
    const { handlers, openWindow } = loadWorker();
    const close = jest.fn();
    let pending: Promise<unknown> = Promise.resolve();
    handlers.notificationclick({
      notification: { close, data: hasData ? { url } : undefined },
      waitUntil: (p: Promise<unknown>) => {
        pending = p;
      },
    });
    await pending;
    expect(close).toHaveBeenCalled();
    return openWindow.mock.calls[0][0] as string;
  }

  it('opens a valid same-origin path', async () => {
    expect(await click('/orders/5?tab=a#top')).toBe(`${ORIGIN}/orders/5?tab=a#top`);
  });

  it('navigates an existing same-origin window', async () => {
    const { handlers, matchAll, openWindow } = loadWorker();
    const navigate = jest.fn().mockResolvedValue(undefined);
    const client = { url: `${ORIGIN}/x`, focus: jest.fn().mockResolvedValue(undefined), navigate };
    matchAll.mockResolvedValue([client]);
    let pending: Promise<unknown> = Promise.resolve();
    handlers.notificationclick({
      notification: { close: jest.fn(), data: { url: '/a' } },
      waitUntil: (p: Promise<unknown>) => {
        pending = p;
      },
    });
    await pending;
    expect(navigate).toHaveBeenCalledWith(`${ORIGIN}/a`);
    expect(openWindow).not.toHaveBeenCalled();
  });

  it.each([
    ['//evil.com'],
    ['/\\evil'],
    ['/a\\b'],
    ['/ok\u007fbad'],
    ['/.//evil.com'],
    ['/a/..//evil.com'],
    ['https://evil.com'],
    ['javascript:alert(1)'],
    [42],
    [null],
    [{}],
    ['/ok\nbad'],
    ['/ok\u0000bad'],
    ['/ok\tbad'],
  ])('falls back to / for %p', async (url) => {
    expect(await click(url)).toBe(`${ORIGIN}/`);
  });

  it('falls back to / when the notification has no data', async () => {
    expect(await click(undefined, false)).toBe(`${ORIGIN}/`);
  });
});
