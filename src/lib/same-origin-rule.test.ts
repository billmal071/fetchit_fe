/**
 * Parity between the two client-side same-origin link rules: the service
 * worker's `safeUrl` (public/sw.js) and the in-app `safeHref`. They must agree
 * on accept/reject so a link that works in the bell also works from a push
 * notification, and neither can be looser than the other. (The backend
 * sanitizeHref also caps length at 512; that is BE-only and not covered here.)
 */
import fs from 'fs';
import path from 'path';
import { safeHref } from './notification-format';

const ORIGIN = 'https://app.test';
const source = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');

function loadSafeUrl(): (value: unknown) => string {
  const self = {
    location: { origin: ORIGIN },
    addEventListener: () => {},
    skipWaiting: () => {},
    registration: {},
    clients: {},
  };
  return new Function('self', `${source}\nreturn safeUrl;`)(self);
}

const safeUrl = loadSafeUrl();

const VALID = ['/', '/shopper', '/a/b?x=1#y', '/orders/5?tab=a#top', '/a/../b'];

const INVALID: unknown[] = [
  '//evil.com',
  '/\\evil',
  '/a\\b',
  '/a/\\evil',
  '/.//evil.com',
  '/a/..//evil.com',
  'https://evil.com',
  'http://evil.com/x',
  'javascript:alert(1)',
  'evil.com',
  'shopper',
  '',
  ' /shopper',
  null,
  undefined,
  42,
  {},
  [],
  true,
  '/ok\nbad',
  '/ok\rbad',
  '/ok\tbad',
  '/ok\u0000bad',
  '/ok\u007fbad',
];

describe('same-origin link rule parity (sw.js safeUrl vs safeHref)', () => {
  it.each(VALID)('both accept %p and agree on the target', (input) => {
    const href = safeHref(input);
    expect(href).not.toBeNull();
    const url = safeUrl(input);
    // safeUrl returns the normalised path; safeHref returns the input as given.
    const normalised = new URL(href as string, ORIGIN);
    expect(url).toBe(normalised.pathname + normalised.search + normalised.hash);
  });

  it.each(INVALID.map((v) => [v]))('both reject %p', (input) => {
    expect(safeHref(input as string)).toBeNull();
    expect(safeUrl(input)).toBe('/');
  });

  it('agrees on accept/reject across the whole corpus', () => {
    for (const input of [...VALID, ...INVALID]) {
      const accepted = safeHref(input as string) !== null;
      // '/' is also the legitimate accepted result for the input '/'.
      const swAccepted = input === '/' ? true : safeUrl(input) !== '/';
      expect({ input, accepted }).toEqual({ input, accepted: swAccepted });
    }
  });
});
